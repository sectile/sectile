import { tryCreateDisabledIdentitySet } from './adapter-runtime.js'
import type { InteractionStateInput } from './interaction.js'
import {
  applyMenuEvent,
  menuCommandFits,
  menuIntent,
  menuLevel,
  synchronizeMenuState,
  tryCreateMenuState,
  type MenuCommand,
  type MenuEvent,
  type MenuPolicies,
  type MenuRules,
  type MenuState,
} from './internal/composites/menu.composite.js'
import {
  createConfiguredController,
  createOwnedSearch,
  type ConfiguredController,
  type ControlHost,
  type OwnedSearch,
  type PreviewedController,
  type SearchedController,
} from './owned-controller.js'
import { unwrap } from './result.js'
import type { Result, StableID } from './shared.js'
import { tryCreateTree, type Tree, type TreeNodeInput, type TreeOptions } from './structures/tree.js'
import type { TypeaheadOptions } from './typeahead.js'

export {
  applyMenuEvent,
  createMenuState,
  resolveMenuHorizontalArrow,
  tryCreateMenuState,
  type MenuCommand,
  type MenuEvent,
  type MenuHorizontalArrow,
  type MenuHorizontalArrowKind,
  type MenuPolicies,
  type MenuRules,
  type MenuState,
  type MenuUpdate,
} from './internal/composites/menu.composite.js'
export type { CursorState } from './internal/state/cursor.state.js'

export interface MenuModel<ID extends StableID = StableID> { readonly tree: Tree<ID> }

export function createMenuModel<ID extends StableID>(items: readonly TreeNodeInput<ID>[], options: TreeOptions = {}): MenuModel<ID> {
  return unwrap(tryCreateMenuModel(items, options))
}

export function tryCreateMenuModel<ID extends StableID>(items: readonly TreeNodeInput<ID>[], options: TreeOptions = {}): Result<MenuModel<ID>> {
  const tree = tryCreateTree(items, options)
  return tree.ok ? { ok: true, value: Object.freeze({ tree: tree.value }) } : tree
}

/** The items of a menu and the rules for them. */
export interface MenuConfiguration<ID extends StableID = StableID> extends Pick<InteractionStateInput, 'disabled'> {
  readonly model: MenuModel<ID>
  /** Items that do nothing. A person still goes to them. */
  readonly disabledItems?: readonly NoInfer<ID>[]
  readonly policies?: MenuPolicies<NoInfer<ID>>
  /** Finds an item beside the current one by the text that a person types. */
  readonly typeahead?: TypeaheadOptions<NoInfer<ID>>
}

/** The value of a menu that its owner may hold. A persistent menu has none, because it is always open. */
export interface MenuControlledValues {
  readonly open?: boolean
}

export interface MenuControllerOptions<ID extends StableID = StableID> extends MenuConfiguration<ID>, MenuControlledValues {
  /** Whether the menu is a part of the page and never closes, as a menu bar. This is settled once and for all. */
  readonly persistent?: boolean
  readonly defaultOpen?: boolean
  readonly defaultHighlightedValue?: NoInfer<ID> | null
  /** The items whose submenus are open at the start, from a root item down. */
  readonly defaultOpenPath?: readonly NoInfer<ID>[]
  readonly onOpenChange?: (open: boolean) => void
  /** Runs for an item that a person chose, after the owner has heard that the menu closes. */
  readonly onInvoke?: (id: NoInfer<ID>) => void
}

/** What a host adds to a menu: how it reads its keys, and what it does for an accepted change. */
export interface MenuHost<ID extends StableID, Input>
  extends Omit<ControlHost<Input, MenuEvent<ID>, MenuCommand<ID>, MenuCommand<ID>, MenuState<ID>>, 'toEffect'> {
  /** Refuses an open state that the host has no room for, before the menu takes the state. */
  readonly admit?: ((open: boolean) => Result<unknown>) | undefined
}

/**
 * A menu without a screen.
 *
 * An owner that holds the open state answers with `syncControlledValues`. A menu that it opens then starts where the
 * event that asked for it leads. One that nobody asked for has no current item, unless `focused` says that the person
 * goes into it. A menu that its owner keeps open stays as it was. An owner that only brings other items passes the open
 * state that it has with them, and may still answer later.
 */
export interface MenuController<ID extends StableID, Input>
  extends ConfiguredController<MenuConfiguration<ID>, MenuState<ID>, MenuEvent<ID>, Input, MenuCommand<ID>, MenuControlledValues>,
    PreviewedController<MenuState<ID>, MenuEvent<ID>>, SearchedController<MenuEvent<ID>, Input> {
  readonly tree: Tree<ID>
  /** Whether the item itself does nothing, also in a menu that is not disabled. Null for an item that the menu does not have. */
  isDisabled(id: ID): boolean | null
}

export function createMenuController<ID extends StableID, Input>(
  options: MenuControllerOptions<ID>,
  host: MenuHost<ID, Input>,
): Result<MenuController<ID, Input>> {
  const { persistent = false, defaultHighlightedValue = null, defaultOpenPath = [] } = options
  const controlled = !persistent && options.open !== undefined
  const opens = persistent || (options.open ?? options.defaultOpen ?? false)
  const prepareSearch = createOwnedSearch<ID, MenuState<ID>>(options.typeahead)
  const { admit: admits, ...rest } = host
  const admit = (state: Result<MenuState<ID>>): Result<MenuState<ID>> => {
    const admitted = state.ok ? admits?.(state.value.open) : undefined
    return admitted === undefined || admitted.ok ? state : admitted
  }
  /** The event that asked for an open menu, until the owner answers. It leads into the items that are there by then. */
  let request: MenuEvent<ID> | undefined
  /** The search that holds what a person has typed. */
  let typed: OwnedSearch<MenuState<ID>, MenuEvent<ID>> | undefined
  /** The items and rules that the menu has until a configuration is accepted. */
  const present = (): unknown => created.ok ? created.value.setup() : undefined
  const created = createConfiguredController({
    name: 'menu',
    prepare: ({ model: { tree }, disabledItems, policies, typeahead }: MenuConfiguration<ID>) => {
      const disabled = tryCreateDisabledIdentitySet({ contains: (id: ID) => tree.has(id) }, disabledItems)
      if (!disabled.ok) return disabled
      const search = prepareSearch(typeahead, ({ open, cursor: { current } }) => open ? { items: menuLevel(tree, current), current } : null)
      if (!search.ok) return search
      const rules: MenuRules<ID> = Object.freeze({
        persistent,
        disabled: (id: ID) => disabled.value.has(id) || policies?.disabled?.(id) === true,
      })
      return { ok: true, value: { tree, rules, search: search.value } }
    },
    create: ({ tree }) =>
      admit(tryCreateMenuState(tree, opens, opens ? defaultHighlightedValue : null, opens ? defaultOpenPath : [])),
    values: {
      open: { controlled, read: (state: MenuState<ID>) => state.open, notify: (open: boolean) => { options.onOpenChange?.(open) } },
    },
    apply: ({ tree, rules }, state, event: MenuEvent<ID>) => applyMenuEvent(tree, state, event, rules),
    reconcile: (_setup, previous, proposed, event) => {
      const asks = controlled && previous.open !== proposed.open
      request = asks && proposed.open ? event : undefined
      return admit({ ok: true, value: asks ? previous : proposed })
    },
    fits: menuCommandFits,
    synchronize: (setup, state, { open, focused }) => {
      const { tree } = setup, asked = request ?? (focused === true ? 'open-popup' : undefined)
      const update = synchronizeMenuState(tree, state, { open, request: asked })
      if (!update.ok) return update
      const admitted = admit({ ok: true, value: update.value.state })
      if (!admitted.ok) return admitted
      // An owner that brings other items repeats the open state that it holds, which is no answer yet.
      if (open !== undefined && (open !== state.open || setup === present())) request = undefined
      return update
    },
    intent: menuIntent,
    // A menu that is a part of the page has nothing to leave while no submenu is open.
    refine: (event, { openPath }) => event === 'escape' && persistent && openPath.length === 0 ? null : event,
    execute: ({ type }: MenuCommand<ID>) => { if (type === 'restore-focus') typed?.end() },
    report: (command) => { if (command.type === 'invoke') options.onInvoke?.(command.id) },
    search: ({ search }) => typed = search,
  }, options, { ...rest, toEffect: (command) => command })
  if (!created.ok) return created
  const { controller, setup } = created.value
  return { ok: true, value: Object.freeze({
    ...controller,
    get tree() { return setup().tree },
    isDisabled: (id: ID) => setup().tree.has(id) ? setup().rules.disabled?.(id) === true : null,
  }) }
}
