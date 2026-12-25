import type { Result, StableID } from '@sectile/core'
import type { RevisionSnapshot } from '@sectile/core/revision'
import type { Tree, TreeNodeInput } from '@sectile/core/tree'
import {
  applyMenuEvent,
  resolveMenuHorizontalArrow,
  tryCreateMenuModel,
  tryCreateMenuState,
  type MenuCommand,
  type MenuEvent,
  type MenuPolicies,
  type MenuState,
} from '@sectile/core/menu'
import { tryCreateTypeahead, type Typeahead, type TypeaheadOptions } from '@sectile/core/typeahead'
import { printableText } from '../choice/terminal-choice.js'
import type { TerminalKeyboardInput } from '../keyboard.js'
import {
  createControlledComponentController,
  tryCreateDisabledIdentitySet,
  type ControlledComponentController,
} from '@sectile/core/adapter-runtime'

export type MenuKind = 'menu' | 'menubar' | 'menu-button' | 'navigation-menu'

export interface MenuControlOptions<ID extends StableID> {
  readonly disabled?: boolean
  readonly items: readonly TreeNodeInput<ID>[]
  readonly kind: MenuKind
  readonly policies?: MenuPolicies<ID>
  readonly disabledItems?: readonly ID[]
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly defaultHighlightedValue?: ID | null
  /** Finds an item of the open row by the text that a person types. */
  readonly typeahead?: TypeaheadOptions<ID>
  readonly onOpenChange?: (open: boolean) => void
  readonly onInvoke?: (id: ID) => void
  readonly onUpdate?: () => void
}

export interface MenuControl<ID extends StableID> {
  getSnapshot(): RevisionSnapshot<MenuState<ID>>
  syncControlledValue(open: boolean): Result<RevisionSnapshot<MenuState<ID>>>
  handleEvent(event: MenuEvent<ID>): boolean
  handleKeyboardInput(input: TerminalKeyboardInput): boolean
}

export function createMenuControl<ID extends StableID>(
  options: MenuControlOptions<ID>,
): Result<MenuControl<ID>> {
  const model = tryCreateMenuModel(options.items)
  if (!model.ok) return model

  const disabledResult = tryCreateDisabledIdentitySet(
    { contains: (id: ID) => model.value.tree.has(id) },
    options.disabledItems,
  )
  if (!disabledResult.ok) return disabledResult
  const typeahead = options.typeahead === undefined ? undefined : tryCreateTypeahead(options.typeahead)
  if (typeahead?.ok === false) return typeahead
  const disabled = disabledResult.value

  const suppliedDisabled = options.policies?.disabled
  const policies: MenuPolicies<ID> = {
    ...options.policies,
    disabled: (id) => disabled.has(id) || (suppliedDisabled?.(id) ?? false),
  }
  const openControlled = options.kind === 'menu-button' && options.open !== undefined
  const initialOpen = options.kind === 'menu-button'
    ? options.open ?? options.defaultOpen ?? false
    : true
  let pendingOpenState: MenuState<ID> | undefined
  const runtime = createControlledComponentController<MenuState<ID>, MenuEvent<ID>, MenuCommand<ID>, boolean>({
    controlled: openControlled,
    interaction: options,
    initial: tryCreateMenuState(
      model.value.tree,
      initialOpen,
      initialOpen ? options.defaultHighlightedValue ?? null : null,
      [],
    ),
    reducer: (state, event) => applyMenuEvent(model.value.tree, state, event, policies),
    create: (requestedOpen, proposed) => {
      const open = options.kind === 'menu-button' ? requestedOpen : true
      const reference = open && !proposed.open ? pendingOpenState ?? proposed : proposed
      const result = tryCreateMenuState(
        model.value.tree,
        open,
        open ? reference.cursor.current : null,
        open ? reference.openPath : [],
      )
      // Keep the canonical opening proposal until the owner accepts or rejects it.
      if (result.ok) pendingOpenState = !open && proposed.open ? proposed : undefined
      return result
    },
    read: (state) => state.open,
    onChange: (open) => options.onOpenChange?.(open),
  })

  return runtime.ok
    ? {
      ok: true,
      value: new TerminalMenuControl(options, model.value.tree, runtime.value, typeahead?.value),
    }
    : runtime
}

class TerminalMenuControl<ID extends StableID> implements MenuControl<ID> {
  readonly #options: MenuControlOptions<ID>
  readonly #tree: Tree<ID>
  readonly #runtime: ControlledComponentController<MenuState<ID>, MenuEvent<ID>, MenuCommand<ID>, boolean>
  readonly #typeahead: Typeahead<ID> | undefined

  public constructor(
    options: MenuControlOptions<ID>,
    tree: Tree<ID>,
    runtime: ControlledComponentController<MenuState<ID>, MenuEvent<ID>, MenuCommand<ID>, boolean>,
    typeahead: Typeahead<ID> | undefined,
  ) {
    this.#options = options
    this.#tree = tree
    this.#runtime = runtime
    this.#typeahead = typeahead
  }

  public getSnapshot(): RevisionSnapshot<MenuState<ID>> {
    return this.#runtime.getSnapshot()
  }

  public syncControlledValue(open: boolean): Result<RevisionSnapshot<MenuState<ID>>> {
    const result = this.#runtime.syncControlledValue(open)
    if (result.ok) this.#options.onUpdate?.()
    return result
  }

  public handleEvent(event: MenuEvent<ID>): boolean {
    const result = this.#runtime.handle(event)
    if (result.ok) {
      for (const effect of result.commands) {
        if (effect.type === 'invoke') this.#options.onInvoke?.(effect.id)
      }
      this.#options.onUpdate?.()
    }
    return result.ok
  }

  public handleKeyboardInput(input: TerminalKeyboardInput): boolean {
    const event = this.#toEvent(input)
    if (this.#search(input, event !== null)) return true
    if (event === null) return false
    this.#typeahead?.end()
    return this.handleEvent(event)
  }

  #toEvent(input: TerminalKeyboardInput): MenuEvent<ID> | null {
    const state = this.getSnapshot().state
    const current = state.cursor.current
    const kind = this.#options.kind
    const horizontal = input.key === 'right' ? 'next' : input.key === 'left' ? 'previous' : null
    // Only the navigation menu keeps a horizontal root row; the terminal menubar
    // projects its roots vertically, so its arrows stay submenu movement.
    if (horizontal !== null && !input.altKey && !input.ctrlKey && kind === 'navigation-menu') {
      // Core resolves root movement and submenu levels from the tree position.
      return resolveMenuHorizontalArrow(this.#tree, state, kind, horizontal)
    }
    return toMenuEvent(input, kind, {
      branch: current !== null && !this.#tree.isLeaf(current),
      nested: current !== null && this.#tree.parentOf(current) !== null,
    })
  }

  /** Goes to the item of the open row whose name a person types, among the ones that the arrows reach. */
  #search(input: TerminalKeyboardInput, acts: boolean): boolean {
    const typeahead = this.#typeahead, { open, cursor: { current } } = this.getSnapshot().state
    const text = typeahead === undefined || !open ? null : printableText(input)
    if (typeahead === undefined || text === null) return false
    const parent = current === null ? null : this.#tree.parentOf(current)
    const items = (parent === null ? null : this.#tree.childrenOf(parent)) ?? this.#tree.roots
    const found = typeahead.type({ text, acts }, { items, current })
    if (found?.ok === true) this.handleEvent({ type: 'focus', id: found.value })
    return found !== null
  }
}

interface MenuKeyboardContext {
  readonly branch: boolean
  readonly nested: boolean
}

function toMenuEvent(
  input: TerminalKeyboardInput,
  kind: MenuKind,
  context: MenuKeyboardContext,
): Extract<MenuEvent, string> | null {
  if (input.altKey || input.ctrlKey) return null
  if (input.key === 'escape') return 'escape'
  if (input.key === 'home') return 'first'
  if (input.key === 'end') return 'last'
  if (input.key === 'enter' || input.key === 'space') {
    return context.branch ? 'open-submenu' : 'invoke'
  }

  if (kind === 'navigation-menu' && !context.nested) {
    if (input.key === 'down' || input.key === 'up') return 'open-submenu'
    return null
  }

  if (input.key === 'down') return 'next'
  if (input.key === 'up') return 'previous'
  if (input.key === 'right') return 'open-submenu'
  if (input.key === 'left') return 'close-submenu'
  return null
}
