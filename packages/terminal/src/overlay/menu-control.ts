import type { Result, StableID } from '@sectile/core'
import { ControllerView } from '@sectile/core/adapter-runtime'
import {
  createMenuController,
  resolveMenuHorizontalArrow,
  tryCreateMenuModel,
  type MenuConfiguration,
  type MenuController,
  type MenuControllerOptions,
  type MenuEvent,
  type MenuState,
} from '@sectile/core/menu'
import type { RevisionSnapshot } from '@sectile/core/revision'
import type { Tree, TreeNodeInput } from '@sectile/core/tree'
import { printableText, unsupportedKey } from '../choice/terminal-choice.js'
import type { TerminalKeyboardInput } from '../keyboard.js'

export type MenuKind = 'menu' | 'menubar' | 'menu-button' | 'navigation-menu'

/** A menu that opens over the page. */
export interface PopupMenuOptions<ID extends StableID> extends Omit<MenuControllerOptions<ID>, 'model' | 'persistent'> {
  readonly items: readonly TreeNodeInput<ID>[]
  readonly onUpdate?: () => void
}

/** A menu that is a part of the page and always open. */
export interface InlineMenuOptions<ID extends StableID> extends Omit<PopupMenuOptions<ID>, 'open' | 'defaultOpen' | 'onOpenChange'> {}

export interface InlineMenu<ID extends StableID> {
  getSnapshot(): RevisionSnapshot<MenuState<ID>>
  /** Puts other items and rules in the place of the old ones. A person keeps the place as far as the new items allow it. */
  configure(configuration: MenuConfiguration<ID>): Result<RevisionSnapshot<MenuState<ID>>>
  handleEvent(event: MenuEvent<ID>): boolean
  handleKeyboardInput(input: TerminalKeyboardInput): boolean
}

export interface PopupMenu<ID extends StableID> extends InlineMenu<ID> {
  /** Takes the open state that the owner holds. */
  syncControlledValue(open: boolean): Result<RevisionSnapshot<MenuState<ID>>>
  /** Puts other items and rules in the place of the old ones. `open` is given exactly when the owner holds it. */
  configure(configuration: MenuConfiguration<ID>, open?: boolean): Result<RevisionSnapshot<MenuState<ID>>>
}

export function createMenuControl<ID extends StableID>(options: PopupMenuOptions<ID>, kind: MenuKind): Result<PopupMenu<ID>> {
  const model = tryCreateMenuModel(options.items)
  if (!model.ok) return model
  const created: Result<MenuController<ID, TerminalKeyboardInput>> = createMenuController(
    { ...options, model: model.value, persistent: kind !== 'menu-button' },
    {
      toEvent: (input, state) => toMenuEvent(input, kind, created.ok ? created.value.tree : model.value.tree, state),
      toText: printableText,
      unsupported: unsupportedKey,
    },
  )
  return created.ok ? { ok: true, value: new TerminalMenu(created.value, options.onUpdate) } : created
}

class TerminalMenu<ID extends StableID> implements PopupMenu<ID> {
  readonly #controller: MenuController<ID, TerminalKeyboardInput>
  readonly #view: ControllerView

  public constructor(controller: MenuController<ID, TerminalKeyboardInput>, onUpdate: (() => void) | undefined) {
    this.#controller = controller
    this.#view = new ControllerView(controller, undefined, onUpdate)
  }

  public getSnapshot(): RevisionSnapshot<MenuState<ID>> { return this.#controller.getSnapshot() }

  public syncControlledValue(open: boolean): Result<RevisionSnapshot<MenuState<ID>>> {
    return this.#view.run(() => this.#controller.syncControlledValues({ open }))
  }

  public configure(configuration: MenuConfiguration<ID>, open?: boolean): Result<RevisionSnapshot<MenuState<ID>>> {
    return this.#view.run(() => this.#controller.configure(configuration, open === undefined ? {} : { open }))
  }

  public handleEvent(event: MenuEvent<ID>): boolean {
    return this.#view.run(() => this.#controller.handleEvent(event).ok)
  }

  public handleKeyboardInput(input: TerminalKeyboardInput): boolean {
    return this.#view.run(() => this.#controller.handleKeyboardInput(input).ok)
  }
}

function toMenuEvent<ID extends StableID>(
  { key, altKey, ctrlKey }: TerminalKeyboardInput,
  kind: MenuKind,
  tree: Tree<ID>,
  state: MenuState<ID>,
): Extract<MenuEvent<ID>, string> | null {
  if (altKey === true || ctrlKey === true) return null
  if (key === 'escape') return 'escape'
  if (key === 'home') return 'first'
  if (key === 'end') return 'last'
  if (key === 'enter' || key === 'space') return 'invoke'
  // Only a navigation menu has its root items in a row. A menu bar lists them from top to bottom, as every other menu.
  if (kind === 'navigation-menu') {
    const { current } = state.cursor, atRoot = current === null || tree.parentOf(current) === null
    if (key === 'right' || key === 'left') return resolveMenuHorizontalArrow(tree, state, kind, key === 'right' ? 'next' : 'previous')
    if (atRoot && key === 'down') return 'open-submenu'
    if (atRoot && key === 'up') return 'previous-root'
  }
  if (key === 'down') return 'next'
  if (key === 'up') return 'previous'
  if (key === 'right') return 'open-submenu'
  if (key === 'left') return 'close-submenu'
  return null
}
