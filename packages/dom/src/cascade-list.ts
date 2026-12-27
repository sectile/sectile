import { createFacadeConnection, createSemanticController, type FacadeConnection, type SemanticController } from '@sectile/core/adapter-runtime'
import type { Result, StableID } from '@sectile/core'
import {
  applyCascadeListEvent,
  cascadeListIntent,
  getCascadeListColumns,
  getCascadeListValuePath,
  reconcileCascadeListState,
  synchronizeCascadeListState,
  tryCreateCascadeListState,
  type CascadeListCommand,
  type CascadeListEvent,
  type CascadeListPolicies,
  type CascadeListState,
} from '@sectile/core/cascade-list'
import { okResult, unwrap } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { horizontalArrow, type ReadingDirection } from './interaction/keyboard.js'
import { holdsFocus } from './internal/focus-loss.js'
import { tryCreateTree, type Tree, type TreeNodeInput } from '@sectile/core/tree'
import {
  createDOMCascadeChoiceBinding,
  type DOMCascadeChoiceBinding,
} from './choice/cascade-binding.js'

export type { TreeNodeInput as CascadeListItemDefinition } from '@sectile/core/tree'
export type { CascadeListPolicies } from '@sectile/core/cascade-list'
export {
  getCascadeChoiceItemAttributes as getCascadeListItemAttributes,
  type CascadeChoiceItemAttributesOptions as CascadeListItemAttributesOptions,
} from './choice/cascade-binding.js'

export interface CascadeListOptions<ID extends StableID = StableID> {
  readonly root: HTMLElement
  readonly direction?: ReadingDirection
  readonly nodes: readonly TreeNodeInput<ID>[]
  /** The items that cannot be used. Keys pass over them, also in a column that is not rendered yet. */
  readonly disabledItems?: readonly ID[]
  readonly policies?: CascadeListPolicies<ID>
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly value?: ID | null
  readonly defaultValue?: ID | null
  readonly highlightedValue?: ID | null
  readonly defaultHighlightedValue?: ID | null
  /** The branches that are open at first. Defaults to those that show the highlighted item, or the value. */
  readonly defaultPath?: readonly ID[]
  readonly label?: string
  readonly onValueChange?: (value: ID | null) => void
  readonly onHighlightedValueChange?: (value: ID | null) => void
  readonly onUpdate?: () => void
}

export type CascadeListValueChangeHandler<ID extends StableID = StableID> = NonNullable<CascadeListOptions<ID>['onValueChange']>
export type CascadeListHighlightedValueChangeHandler<ID extends StableID = StableID> = NonNullable<CascadeListOptions<ID>['onHighlightedValueChange']>
export type CascadeListUpdateHandler<ID extends StableID = StableID> = NonNullable<CascadeListOptions<ID>['onUpdate']>

export type CascadeListEffect<ID extends StableID = StableID> =
  | { readonly type: 'focus-option'; readonly id: ID }
  | { readonly type: 'select-value'; readonly id: ID }

export interface CascadeListControlledValues<ID extends StableID = StableID> {
  readonly value?: ID | null
  readonly highlightedValue?: ID | null
}

export interface CascadeListConnection<ID extends StableID = StableID> {
  readonly tree: Tree<ID>
  getSnapshot(): RevisionSnapshot<CascadeListState<ID>>
  getColumns(): readonly (readonly ID[])[]
  getValuePath(): readonly ID[]
  syncControlledValues(values: CascadeListControlledValues<ID>): Result<RevisionSnapshot<CascadeListState<ID>>>
  setColumnAttributes(element: HTMLElement, parentID?: ID | null, label?: string): void
  setItemAttributes(element: HTMLElement, id: ID): void
  handleEvent(event: CascadeListEvent<ID>): boolean
  disconnect(): void
}

export function createCascadeList<ID extends StableID>(
  options: CascadeListOptions<ID>,
): FacadeConnection<CascadeListConnection<ID>> {
  return unwrap(tryCreateCascadeList(options))
}

export function tryCreateCascadeList<ID extends StableID>(
  options: CascadeListOptions<ID>,
): Result<FacadeConnection<CascadeListConnection<ID>>> {
  return createFacadeConnection(options, tryCreateCascadeListConnection)
}

function tryCreateCascadeListConnection<ID extends StableID>(
  options: CascadeListOptions<ID>,
): Result<CascadeListConnection<ID>> {
  const tree = tryCreateTree(options.nodes)
  if (!tree.ok) return tree
  const disabled = new Set(options.disabledItems ?? [])
  for (const id of disabled) {
    if (!tree.value.has(id)) {
      return {
        ok: false,
        error: {
          class: 'construction',
          code: 'disabled-item-outside-domain',
          message: 'Every disabled cascade list item must exist in the tree.',
          details: { id },
        },
      }
    }
  }
  const suppliedEligibility = options.policies?.eligible
  const policies: CascadeListPolicies<ID> = {
    ...options.policies,
    eligible: (id) => !disabled.has(id) && (suppliedEligibility?.(id) ?? true),
  }
  const controlled = {
    value: options.value !== undefined,
    highlighted: options.highlightedValue !== undefined,
  }
  const runtime = createSemanticController<CascadeListState<ID>, CascadeListEvent<ID>, CascadeListCommand<ID>, CascadeListEffect<ID>>({
    interaction: options,
    interactionIntent: (event, state) => cascadeListIntent(tree.value, event, { ...policies, highlighted: state.highlighted }),
    initial: tryCreateCascadeListState(tree.value, {
      value: options.value === undefined ? options.defaultValue ?? null : options.value,
      ...(options.highlightedValue !== undefined ? { highlighted: options.highlightedValue }
        : options.defaultHighlightedValue !== undefined ? { highlighted: options.defaultHighlightedValue } : {}),
      ...(options.defaultPath === undefined ? {} : { path: options.defaultPath }),
    }),
    reducer: (state, event) => applyCascadeListEvent(tree.value, state, event, policies),
    reconcile: (previous, proposed) => okResult(reconcileCascadeListState(tree.value, previous, proposed, controlled)),
    notify: [
      (previous, proposed) => {
        if (previous.value !== proposed.value) options.onValueChange?.(proposed.value)
      },
      (previous, proposed) => {
        if (previous.highlighted !== proposed.highlighted) options.onHighlightedValueChange?.(proposed.highlighted)
      },
    ],
    toEffect: (command) => command.type === 'focus'
      ? { type: 'focus-option', id: command.id }
      : command,
  })
  if (!runtime.ok) return runtime
  return {
    ok: true,
    value: new DOMCascadeListConnection({ options, tree: tree.value, runtime: runtime.value, disabled, controlled, eligible: policies.eligible! }),
  }
}

interface DOMCascadeListContext<ID extends StableID> {
  readonly options: CascadeListOptions<ID>
  readonly tree: Tree<ID>
  readonly runtime: SemanticController<CascadeListState<ID>, CascadeListEvent<ID>, CascadeListEffect<ID>>
  readonly disabled: ReadonlySet<ID>
  readonly controlled: { readonly value: boolean; readonly highlighted: boolean }
  readonly eligible: (id: ID) => boolean
}

class DOMCascadeListConnection<ID extends StableID> implements CascadeListConnection<ID> {
  public readonly tree: Tree<ID>
  readonly #options: CascadeListOptions<ID>
  readonly #runtime: SemanticController<CascadeListState<ID>, CascadeListEvent<ID>, CascadeListEffect<ID>>
  readonly #controlled: { readonly value: boolean; readonly highlighted: boolean }
  readonly #choice: DOMCascadeChoiceBinding<ID>

  public constructor({ options, tree, runtime, disabled, controlled, eligible }: DOMCascadeListContext<ID>) {
    this.#options = options
    this.tree = tree
    this.#runtime = runtime
    this.#controlled = controlled
    this.#choice = createDOMCascadeChoiceBinding<ID, CascadeListEvent<ID>>({
      root: options.root,
      surface: options.root,
      tree,
      disabledItems: disabled,
      eligible,
      disabled: options.disabled,
      readOnly: options.readOnly,
      label: options.label,
      scope: 'cascade-list',
      readState: () => this.getSnapshot().state,
      handleEvent: (event) => this.handleEvent(event),
      toEvent: (event) => toCascadeListEvent(event, options.direction),
    })
  }

  public getSnapshot(): RevisionSnapshot<CascadeListState<ID>> {
    return this.#runtime.getSnapshot()
  }

  public getColumns(): readonly (readonly ID[])[] {
    return getCascadeListColumns(this.tree, this.getSnapshot().state)
  }

  public getValuePath(): readonly ID[] {
    return getCascadeListValuePath(this.tree, this.getSnapshot().state.value)
  }

  public syncControlledValues(values: CascadeListControlledValues<ID>): Result<RevisionSnapshot<CascadeListState<ID>>> {
    if (this.#controlled.value !== (values.value !== undefined)
      || this.#controlled.highlighted !== (values.highlightedValue !== undefined)) {
      return {
        ok: false,
        error: {
          class: 'construction',
          code: 'controlled-shape-mismatch',
          message: 'Controlled cascade list values must preserve their construction-time shape.',
        },
      }
    }
    const { state } = this.getSnapshot()
    const result = this.#runtime.replace(synchronizeCascadeListState(this.tree, state, {
      ...(values.value === undefined ? {} : { value: values.value }),
      ...(values.highlightedValue === undefined ? {} : { highlighted: values.highlightedValue }),
      focused: holdsFocus(this.#options.root),
    }))
    if (result.ok) {
      this.#choice.update()
      this.#options.onUpdate?.()
      this.#choice.followHighlight(state.highlighted)
    }
    return result
  }

  public setColumnAttributes(element: HTMLElement, parentID: ID | null = null, label?: string): void {
    this.#choice.setColumnAttributes(element, parentID, label)
  }

  public setItemAttributes(element: HTMLElement, id: ID): void {
    this.#choice.setItemAttributes(element, id)
  }

  public handleEvent(event: CascadeListEvent<ID>): boolean {
    const result = this.#runtime.handle(event)
    if (!result.ok) return false
    this.#choice.update()
    for (const effect of result.commands) {
      if (effect.type === 'focus-option') this.#choice.focusItem(effect.id)
    }
    this.#options.onUpdate?.()
    return true
  }

  public disconnect(): void {
    this.#choice.disconnect()
  }
}

export function toCascadeListEvent<ID extends StableID>(
  input: Pick<KeyboardEvent, 'key' | 'altKey' | 'ctrlKey' | 'metaKey'>,
  direction: ReadingDirection = 'ltr',
): CascadeListEvent<ID> | null {
  if (input.altKey || input.ctrlKey || input.metaKey) return null
  if (input.key === 'ArrowDown') return 'next'
  if (input.key === 'ArrowUp') return 'previous'
  const horizontal = horizontalArrow(input.key, direction)
  if (horizontal !== null) return horizontal === 'next' ? 'right' : 'left'
  if (input.key === 'Home') return 'first'
  if (input.key === 'End') return 'last'
  if (input.key === 'Enter' || input.key === ' ') return 'select'
  return null
}
