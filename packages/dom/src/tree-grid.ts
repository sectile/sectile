import { createFacadeConnection, createSemanticController, type FacadeConnection, type SemanticController } from '@sectile/core/adapter-runtime'
import { controlledFieldError as fieldError } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result, SectileError, StableID } from '@sectile/core'
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision'
import {
  applyTreeGridEvent,
  tryCreateTreeGridModelFromRows,
  tryCreateTreeGridState,
  type TreeGridCommand,
  type TreeGridEditMode,
  type TreeGridEvent,
  type TreeGridModel,
  type TreeGridPolicies,
  type TreeGridRowInput,
  type TreeGridState,
} from '@sectile/core/tree-grid'
import { findDelegatedStableID } from './identity/delegated-event.js'
import { stableIDToken } from './identity.js'
import { projectAccessibleLabel, setInteractionAttributes, setDisclosureAccessibility } from './interaction/interaction.attributes.js'
import { DOMCompositeFocusEntry } from './composite/focus-entry.js'

export {
  getDisclosureAccessibilityAttributes,
  type DisclosureAccessibilityAttributes,
  type DisclosureAccessibilityOptions,
} from './interaction/interaction.attributes.js'
export type {
  TreeGridEditMode,
  TreeGridPolicies,
  TreeGridRowInput,
} from '@sectile/core/tree-grid'

export interface KeyboardInput {
  readonly key: string
  readonly altKey?: boolean
  readonly ctrlKey?: boolean
  readonly metaKey?: boolean
  readonly isComposing?: boolean
}

export type TreeGridEffect<CellID extends StableID = StableID> =
  | { readonly type: 'focus-element'; readonly id: CellID }
  | { readonly type: 'begin-cell-edit'; readonly id: CellID }
  | { readonly type: 'commit-cell-edit'; readonly id: CellID }
  | { readonly type: 'cancel-cell-edit'; readonly id: CellID }

export interface TreeGridValueChangeDetails<CellID extends StableID = StableID> {
  readonly value: CellID | null
  readonly previousValue: CellID | null
}

export interface TreeGridExpandedChangeDetails<RowID extends StableID = StableID> {
  readonly value: readonly RowID[]
  readonly previousValue: readonly RowID[]
}

export interface TreeGridHighlightChangeDetails<CellID extends StableID = StableID> {
  readonly value: CellID | null
  readonly previousValue: CellID | null
}

export interface TreeGridEditModeChangeDetails {
  readonly value: TreeGridEditMode
  readonly previousValue: TreeGridEditMode
}

export interface TreeGridControllerOptions<
  RowID extends StableID = StableID,
  CellID extends StableID = StableID,
> {
  readonly model: TreeGridModel<RowID, CellID>
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly policies?: TreeGridPolicies<CellID>
  readonly value?: CellID | null
  readonly defaultValue?: CellID | null
  readonly expandedValue?: readonly RowID[]
  readonly defaultExpandedValue?: readonly RowID[]
  readonly highlightedValue?: CellID | null
  readonly defaultHighlightedValue?: CellID | null
  readonly editMode?: TreeGridEditMode
  readonly defaultEditMode?: TreeGridEditMode
  readonly onValueChange?: (change: TreeGridValueChangeDetails<CellID>) => void
  readonly onExpandedValueChange?: (change: TreeGridExpandedChangeDetails<RowID>) => void
  readonly onHighlightedValueChange?: (change: TreeGridHighlightChangeDetails<CellID>) => void
  readonly onEditModeChange?: (change: TreeGridEditModeChangeDetails) => void
}

export type TreeGridControllerValueChangeHandler<RowID extends StableID = StableID, CellID extends StableID = StableID> = NonNullable<TreeGridControllerOptions<RowID, CellID>['onValueChange']>
export type TreeGridControllerExpandedValueChangeHandler<RowID extends StableID = StableID, CellID extends StableID = StableID> = NonNullable<TreeGridControllerOptions<RowID, CellID>['onExpandedValueChange']>
export type TreeGridControllerHighlightedValueChangeHandler<RowID extends StableID = StableID, CellID extends StableID = StableID> = NonNullable<TreeGridControllerOptions<RowID, CellID>['onHighlightedValueChange']>
export type TreeGridControllerEditModeChangeHandler<RowID extends StableID = StableID, CellID extends StableID = StableID> = NonNullable<TreeGridControllerOptions<RowID, CellID>['onEditModeChange']>

export interface TreeGridControlledValues<
  RowID extends StableID = StableID,
  CellID extends StableID = StableID,
> {
  readonly value?: CellID | null
  readonly expandedValue?: readonly RowID[]
  readonly highlightedValue?: CellID | null
  readonly editMode?: TreeGridEditMode
}

export interface TreeGridController<
  RowID extends StableID = StableID,
  CellID extends StableID = StableID,
> {
  readonly model: TreeGridModel<RowID, CellID>
  getSnapshot(): RevisionSnapshot<TreeGridState<RowID, CellID>>
  syncControlledValues(
    values: TreeGridControlledValues<RowID, CellID>,
  ): Result<RevisionSnapshot<TreeGridState<RowID, CellID>>>
  handleKeyboardInput(
    input: KeyboardInput,
    expectedRevision?: number,
  ): RevisionResult<TreeGridState<RowID, CellID>, TreeGridEffect<CellID>>
  handleEvent(
    event: TreeGridEvent<RowID, CellID>,
    expectedRevision?: number,
  ): RevisionResult<TreeGridState<RowID, CellID>, TreeGridEffect<CellID>>
}

export interface TreeGridTransitionDetails<
  RowID extends StableID = StableID,
  CellID extends StableID = StableID,
> {
  readonly event: TreeGridEvent<RowID, CellID>
  readonly result: RevisionResult<TreeGridState<RowID, CellID>, TreeGridEffect<CellID>>
}

export interface TreeGridConnectionOptions<
  RowID extends StableID = StableID,
  CellID extends StableID = StableID,
> {
  readonly controller: TreeGridController<RowID, CellID>
  readonly root: HTMLElement
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly getCellValue: (id: CellID) => string
  readonly setCellValue: (id: CellID, value: string) => void
  readonly onTransition?: (details: TreeGridTransitionDetails<RowID, CellID>) => void
  readonly onUpdate?: () => void
}

export type TreeGridConnectionCellValueResolver<RowID extends StableID = StableID, CellID extends StableID = StableID> = NonNullable<TreeGridConnectionOptions<RowID, CellID>['getCellValue']>
export type TreeGridConnectionCellValueSetter<RowID extends StableID = StableID, CellID extends StableID = StableID> = NonNullable<TreeGridConnectionOptions<RowID, CellID>['setCellValue']>
export type TreeGridConnectionTransitionHandler<RowID extends StableID = StableID, CellID extends StableID = StableID> = NonNullable<TreeGridConnectionOptions<RowID, CellID>['onTransition']>
export type TreeGridConnectionUpdateHandler<RowID extends StableID = StableID, CellID extends StableID = StableID> = NonNullable<TreeGridConnectionOptions<RowID, CellID>['onUpdate']>

export interface TreeGridRowAttributes {
  readonly rowIndex: number
  readonly level: number
  readonly expanded?: boolean
}

export interface TreeGridCellAttributes<CellID extends StableID = StableID> {
  readonly id: CellID
  readonly columnIndex: number
}

export interface TreeGridRootAttributesOptions {
  readonly rowCount: number
  readonly columnCount: number
  readonly disabled?: boolean
  readonly readOnly?: boolean
  /** Whether the current cell exists and can receive focus; otherwise the root is the Tab entry. */
  readonly currentAvailable: boolean
}

export interface TreeGridCellAttributesOptions {
  /** One-based column index. */
  readonly columnIndex: number
  readonly selected: boolean
  readonly current: boolean
  /** Whether the whole tree grid is disabled. */
  readonly disabled?: boolean
}

type TreeGridAttributeRecord = Readonly<Record<string, string | number | undefined>>

/** Accessibility attributes the tree-grid connection projects on its root, for server rendering and hydration. */
export function getTreeGridRootAttributes(options: TreeGridRootAttributesOptions): TreeGridAttributeRecord {
  return Object.freeze({
    role: 'treegrid', 'aria-rowcount': String(options.rowCount), 'aria-colcount': String(options.columnCount),
    'aria-disabled': options.disabled === true ? 'true' : undefined,
    'aria-readonly': options.readOnly === true ? 'true' : undefined,
    tabindex: options.disabled !== true && !options.currentAvailable ? 0 : -1,
  })
}

/** Accessibility attributes the tree-grid connection projects on one row, for server rendering and hydration. */
export function getTreeGridRowAttributes(options: TreeGridRowAttributes): TreeGridAttributeRecord {
  return Object.freeze({
    role: 'row', 'aria-rowindex': String(options.rowIndex), 'aria-level': String(options.level),
    'aria-expanded': options.expanded === undefined ? undefined : String(options.expanded),
  })
}

/** Accessibility attributes the tree-grid connection projects on one cell, for server rendering and hydration. */
export function getTreeGridCellAttributes(options: TreeGridCellAttributesOptions): TreeGridAttributeRecord {
  return Object.freeze({
    role: 'gridcell', 'aria-colindex': String(options.columnIndex), 'aria-selected': String(options.selected),
    tabindex: options.current && options.disabled !== true ? 0 : -1,
  })
}

function projectAttributes(element: HTMLElement, attributes: TreeGridAttributeRecord, names: readonly string[]): void {
  for (const name of names) {
    const value = attributes[name]
    if (value === undefined) element.removeAttribute(name)
    else if (element.getAttribute(name) !== String(value)) element.setAttribute(name, String(value))
  }
}

export interface TreeGridEditorOptions<CellID extends StableID = StableID> {
  readonly id: CellID
  readonly label?: string
}

export interface TreeGridConnection<
  RowID extends StableID = StableID,
  CellID extends StableID = StableID,
> {
  readonly model: TreeGridModel<RowID, CellID>
  getSnapshot(): RevisionSnapshot<TreeGridState<RowID, CellID>>
  syncControlledValues(
    values: TreeGridControlledValues<RowID, CellID>,
  ): Result<RevisionSnapshot<TreeGridState<RowID, CellID>>>
  setGridAttributes(rowCount: number, columnCount: number): void
  setRowAttributes(element: HTMLElement, attributes: TreeGridRowAttributes): void
  setCellAttributes(
    element: HTMLElement,
    attributes: TreeGridCellAttributes<CellID>,
  ): void
  setDisclosureAttributes(element: HTMLElement, id: RowID): void
  bindEditor(element: HTMLInputElement, options: TreeGridEditorOptions<CellID>): void
  unbindEditor(element: HTMLInputElement): void
  handleEvent(event: TreeGridEvent<RowID, CellID>): boolean
  handleKeyboardEvent(event: KeyboardEvent): boolean
  focusCurrent(): void
  disconnect(): void
}

export type TreeGridOptions<
  RowID extends StableID = StableID,
  CellID extends StableID = StableID,
> = Omit<TreeGridControllerOptions<RowID, CellID>, 'model'>
  & Omit<TreeGridConnectionOptions<RowID, CellID>, 'controller'>
  & { readonly rows: readonly TreeGridRowInput<RowID, CellID>[] }

export function createTreeGridController<
  RowID extends StableID,
  CellID extends StableID,
>(
  options: TreeGridControllerOptions<RowID, CellID>,
): Result<TreeGridController<RowID, CellID>> {
  const value = options.value !== undefined ? options.value : options.defaultValue ?? null
  const initial = tryCreateTreeGridState(options.model, {
    selected: value === null ? [] : [value],
    anchor: value,
    expanded: options.expandedValue ?? options.defaultExpandedValue ?? [],
    current: options.highlightedValue !== undefined
      ? options.highlightedValue
      : options.defaultHighlightedValue ?? null,
    editMode: options.editMode ?? options.defaultEditMode ?? 'navigation',
  })
  if (!initial.ok) return initial
  const valueControlled = options.value !== undefined
  const expandedControlled = options.expandedValue !== undefined
  const highlightControlled = options.highlightedValue !== undefined
  const editModeControlled = options.editMode !== undefined
  const runtime = createSemanticController<
    TreeGridState<RowID, CellID>,
    TreeGridEvent<RowID, CellID>,
    TreeGridCommand<CellID>,
    TreeGridEffect<CellID>
  >({
    initial,
    reducer: (state, event) => applyTreeGridEvent(options.model, state, event, options.policies ?? {}),
    reconcile: (previous, proposed) => controlledState(
      options.model,
      previous,
      proposed,
      valueControlled,
      expandedControlled,
      highlightControlled,
      editModeControlled,
    ),
    notify: treeGridNotifiers(options),
    toEffect: toTreeGridEffect,
    interaction: options,
    interactionIntent: treeGridIntent,
  })
  return runtime.ok ? { ok: true, value: new DOMTreeGridController(options, runtime.value) } : runtime
}

export function createTreeGrid<RowID extends StableID, CellID extends StableID>(
  options: TreeGridOptions<RowID, CellID>,
): FacadeConnection<TreeGridConnection<RowID, CellID>> {
  return unwrap(tryCreateTreeGrid(options))
}

export function tryCreateTreeGrid<RowID extends StableID, CellID extends StableID>(
  options: TreeGridOptions<RowID, CellID>,
): Result<FacadeConnection<TreeGridConnection<RowID, CellID>>> {
  return createFacadeConnection(options, tryCreateTreeGridConnection)
}

function tryCreateTreeGridConnection<RowID extends StableID, CellID extends StableID>(
  options: TreeGridOptions<RowID, CellID>,
): Result<TreeGridConnection<RowID, CellID>> {
  const model = tryCreateTreeGridModelFromRows(options.rows)
  if (!model.ok) return model
  const controller = createTreeGridController({ ...options, model: model.value })
  if (!controller.ok) return controller
  return { ok: true, value: connectTreeGrid({ ...options, controller: controller.value }) }
}

export function connectTreeGrid<RowID extends StableID, CellID extends StableID>(
  options: TreeGridConnectionOptions<RowID, CellID>,
): TreeGridConnection<RowID, CellID> {
  return new DOMTreeGridConnection(options)
}

export function toTreeGridEvent<
  RowID extends StableID = StableID,
  CellID extends StableID = StableID,
>(
  input: KeyboardInput,
  editMode: TreeGridEditMode = 'navigation',
): TreeGridEvent<RowID, CellID> | null {
  if (input.isComposing === true) return null
  const jump = input.ctrlKey === true || input.metaKey === true
  if (editMode === 'navigation' && input.altKey !== true && (input.key === 'Home' || input.key === 'End')) {
    return input.key === 'Home' ? jump ? 'first' : 'row-start' : jump ? 'last' : 'row-end'
  }
  if (jump) return null
  if (editMode === 'editing') {
    if (input.altKey === true) return null
    if (input.key === 'Enter') return 'commit-edit'
    if (input.key === 'Escape') return 'cancel-edit'
    if (input.key === 'F2') return 'start-edit'
    return null
  }
  if (input.altKey === true) {
    if (input.key === 'ArrowRight') return 'expand'
    if (input.key === 'ArrowLeft') return 'collapse'
    return null
  }
  if (input.key === 'ArrowLeft') return 'left'
  if (input.key === 'ArrowRight') return 'right'
  if (input.key === 'ArrowUp') return 'up'
  if (input.key === 'ArrowDown') return 'down'
  if (input.key === ' ') return 'select'
  if (input.key === 'Enter' || input.key === 'F2') return 'start-edit'
  return null
}

export function toTreeGridEffect<CellID extends StableID>(
  command: TreeGridCommand<CellID>,
): TreeGridEffect<CellID> {
  if (command.type === 'focus') {
    return Object.freeze({ type: 'focus-element', id: command.id })
  }
  if (command.type === 'begin-edit') {
    return Object.freeze({ type: 'begin-cell-edit', id: command.id })
  }
  if (command.type === 'commit-edit') {
    return Object.freeze({ type: 'commit-cell-edit', id: command.id })
  }
  return Object.freeze({ type: 'cancel-cell-edit', id: command.id })
}

class DOMTreeGridConnection<RowID extends StableID, CellID extends StableID>
  implements TreeGridConnection<RowID, CellID> {
  public readonly model: TreeGridModel<RowID, CellID>
  readonly #controller: TreeGridController<RowID, CellID>
  readonly #root: HTMLElement
  readonly #getCellValue: (id: CellID) => string
  readonly #setCellValue: (id: CellID, value: string) => void
  readonly #onTransition:
    | ((details: TreeGridTransitionDetails<RowID, CellID>) => void)
    | undefined
  readonly #onUpdate: (() => void) | undefined
  readonly #disabled: boolean
  readonly #readOnly: boolean
  readonly #focusEntry: DOMCompositeFocusEntry<CellID>
  readonly #handleKeydown: (event: KeyboardEvent) => void
  readonly #handleClick: (event: MouseEvent) => void
  readonly #handleDoubleClick: (event: MouseEvent) => void
  readonly #editors = new Map<HTMLInputElement, {
    readonly id: CellID
    readonly input: () => void
    readonly compositionStart: () => void
    readonly compositionEnd: () => void
  }>()
  #lastCellClick: { readonly id: CellID; readonly time: number } | null = null
  #editBaseline: { readonly id: CellID; readonly value: string } | null = null
  #composing = false
  #compositionEditor: HTMLInputElement | null = null
  #commitAfterComposition = false
  #active = true
  #compositionCommitTimer: ReturnType<typeof setTimeout> | null = null

  public constructor(options: TreeGridConnectionOptions<RowID, CellID>) {
    this.#controller = options.controller
    this.model = options.controller.model
    this.#root = options.root
    this.#getCellValue = options.getCellValue
    this.#setCellValue = options.setCellValue
    this.#onTransition = options.onTransition
    this.#onUpdate = options.onUpdate
    this.#disabled = options.disabled === true
    this.#readOnly = options.readOnly === true
    this.#focusEntry = new DOMCompositeFocusEntry({
      mode: 'root', root: this.#root, current: this.#controller.getSnapshot().state.cursor.current,
      rootEnabled: !this.#disabled,
    })
    setInteractionAttributes(this.#root, options, false, true)
    this.#trackEditBaseline(this.#controller.getSnapshot().state)
    this.#handleKeydown = (event): void => {
      if (this.handleKeyboardEvent(event)) event.preventDefault()
    }
    this.#handleClick = (event): void => {
      const disclosureID = findDelegatedStableID(event.target, this.#root, 'treeGridDisclosureId')
      if (disclosureID !== null) {
        const id = disclosureID as RowID
        const expanded = this.#controller.getSnapshot().state.expansion.has(id)
        this.handleEvent({ type: 'set-expanded', id, open: !expanded })
        return
      }
      const id = findDelegatedStableID(event.target, this.#root, 'cellId')
      if (id === null || this.#controller.getSnapshot().state.editMode === 'editing') return
      const cellID = id as CellID
      const time = Number.isFinite(event.timeStamp) ? event.timeStamp : Date.now()
      if (
        this.#lastCellClick?.id === cellID
        && time - this.#lastCellClick.time >= 0
        && time - this.#lastCellClick.time <= 500
      ) {
        this.#lastCellClick = null
        this.handleEvent({ type: 'start-edit', id: cellID })
        return
      }
      this.#lastCellClick = Object.freeze({ id: cellID, time })
      this.handleEvent({ type: 'select', id: cellID })
    }
    this.#handleDoubleClick = (event): void => {
      const id = findDelegatedStableID(event.target, this.#root, 'cellId')
      const state = this.#controller.getSnapshot().state
      if (id !== null && !(state.editMode === 'editing' && state.cursor.current === id)) {
        this.handleEvent({ type: 'start-edit', id: id as CellID })
      }
    }
    this.#root.addEventListener('keydown', this.#handleKeydown)
    this.#root.addEventListener('click', this.#handleClick)
    this.#root.addEventListener('dblclick', this.#handleDoubleClick)
  }

  public getSnapshot(): RevisionSnapshot<TreeGridState<RowID, CellID>> {
    return this.#controller.getSnapshot()
  }

  public syncControlledValues(
    values: TreeGridControlledValues<RowID, CellID>,
  ): Result<RevisionSnapshot<TreeGridState<RowID, CellID>>> {
    const result = this.#controller.syncControlledValues(values)
    if (result.ok) {
      this.#trackEditBaseline(result.value.state)
      this.#focusEntry.setCurrent(result.value.state.cursor.current)
      this.#onUpdate?.()
      this.focusCurrent()
    }
    return result
  }

  public setGridAttributes(rowCount: number, columnCount: number): void {
    projectAttributes(this.#root, getTreeGridRootAttributes({ rowCount, columnCount, currentAvailable: false }),
      ['role', 'aria-rowcount', 'aria-colcount'])
  }

  public setRowAttributes(element: HTMLElement, attributes: TreeGridRowAttributes): void {
    projectAttributes(element, getTreeGridRowAttributes(attributes), ['role', 'aria-rowindex', 'aria-level', 'aria-expanded'])
  }

  public setCellAttributes(
    element: HTMLElement,
    attributes: TreeGridCellAttributes<CellID>,
  ): void {
    const state = this.#controller.getSnapshot().state
    element.dataset['cellId'] = stableIDToken(attributes.id)
    projectAttributes(element, getTreeGridCellAttributes({
      columnIndex: attributes.columnIndex, selected: state.selection.has(attributes.id), current: false,
    }), ['role', 'aria-colindex', 'aria-selected'])
    this.#focusEntry.bind(element, attributes.id, { available: !this.#disabled })
  }

  public setDisclosureAttributes(element: HTMLElement, id: RowID): void {
    element.dataset['treeGridDisclosureId'] = stableIDToken(id)
    setDisclosureAccessibility(element, this.#controller.getSnapshot().state.expansion.has(id), this.#disabled)
  }

  public bindEditor(element: HTMLInputElement, options: TreeGridEditorOptions<CellID>): void {
    const previous = this.#editors.get(element)
    setInteractionAttributes(element, {
      disabled: this.#disabled,
      readOnly: this.#readOnly,
    }, true, true)
    projectAccessibleLabel(element, treeGridEditorLabels, () => options.label ?? `Edit ${String(options.id)}`)
    if (previous?.id === options.id) {
      if (!this.#composing && (typeof document === 'undefined' || document.activeElement !== element)) {
        const value = this.#getCellValue(options.id)
        if (element.value !== value) element.value = value
      }
      return
    }
    if (previous !== undefined) {
      this.unbindEditor(element)
    }
    const value = this.#getCellValue(options.id)
    if (element.value !== value) element.value = value
    const input = (): void => {
      this.#setCellValue(options.id, element.value)
    }
    const compositionStart = (): void => {
      if (this.#compositionCommitTimer !== null) clearTimeout(this.#compositionCommitTimer)
      this.#compositionCommitTimer = null
      this.#compositionEditor = element
      this.#composing = true
      this.#commitAfterComposition = false
    }
    const compositionEnd = (): void => {
      if (this.#compositionEditor !== element) return
      this.#composing = false
      if (!this.#commitAfterComposition) {
        this.#compositionEditor = null
        return
      }
      this.#commitAfterComposition = false
      if (this.#compositionCommitTimer !== null) clearTimeout(this.#compositionCommitTimer)
      this.#compositionCommitTimer = setTimeout((): void => {
        this.#compositionCommitTimer = null
        this.#compositionEditor = null
        if (!this.#active) return
        if (this.#controller.getSnapshot().state.editMode !== 'editing') return
        this.#dispatchKeyboardInput({ key: 'Enter' })
      }, 0)
    }
    element.addEventListener('input', input)
    element.addEventListener('compositionstart', compositionStart)
    element.addEventListener('compositionend', compositionEnd)
    this.#editors.set(element, { id: options.id, input, compositionStart, compositionEnd })
  }

  public unbindEditor(element: HTMLInputElement): void {
    const listeners = this.#editors.get(element)
    if (listeners === undefined) return
    element.removeEventListener('input', listeners.input)
    element.removeEventListener('compositionstart', listeners.compositionStart)
    element.removeEventListener('compositionend', listeners.compositionEnd)
    this.#editors.delete(element)
    if (this.#compositionEditor !== element) return
    this.#compositionEditor = null
    this.#composing = false
    this.#commitAfterComposition = false
    if (this.#compositionCommitTimer !== null) clearTimeout(this.#compositionCommitTimer)
    this.#compositionCommitTimer = null
  }

  public handleKeyboardEvent(event: KeyboardEvent): boolean {
    const isComposing = event.isComposing || this.#composing
    if (
      isComposing
      && event.key === 'Enter'
      && this.#controller.getSnapshot().state.editMode === 'editing'
    ) {
      this.#commitAfterComposition = true
    }
    return this.#dispatchKeyboardInput({
      key: event.key,
      altKey: event.altKey,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      isComposing,
    })
  }

  public focusCurrent(): void {
    queueMicrotask((): void => {
      if (!this.#active) return
      const state = this.#controller.getSnapshot().state
      const current = state.cursor.current
      if (current === null) {
        this.#root.focus()
        return
      }
      const element = this.#focusEntry.elementFor(current)
      if (element === undefined) return
      const input = state.editMode === 'editing'
        ? element.querySelector<HTMLInputElement>('input')
        : null
      if (input !== null) {
        input.focus()
        input.select()
      } else {
        element.focus()
      }
    })
  }

  public disconnect(): void {
    this.#active = false
    if (this.#compositionCommitTimer !== null) clearTimeout(this.#compositionCommitTimer)
    this.#compositionCommitTimer = null
    this.#root.removeEventListener('keydown', this.#handleKeydown)
    this.#root.removeEventListener('click', this.#handleClick)
    this.#root.removeEventListener('dblclick', this.#handleDoubleClick)
    this.#focusEntry.disconnect()
    for (const element of this.#editors.keys()) this.unbindEditor(element)
  }

  #dispatchKeyboardInput(input: KeyboardInput): boolean {
    const event = toTreeGridEvent<RowID, CellID>(
      input,
      this.#controller.getSnapshot().state.editMode,
    )
    if (event === null) return false
    return this.handleEvent(event)
  }

  public handleEvent(event: TreeGridEvent<RowID, CellID>): boolean {
    const result = this.#controller.handleEvent(event)
    if (result.ok) this.#applyEffects(result.commands)
    this.#onTransition?.(Object.freeze({ event, result }))
    if (result.ok) {
      this.#focusEntry.setCurrent(result.snapshot.state.cursor.current)
      this.#onUpdate?.()
      this.focusCurrent()
    }
    return result.ok
  }

  /**
   * Editing that a controlled value opens, or that the initial state starts in, produces no
   * `begin-cell-edit` effect, so the baseline Escape restores is recorded here from the state, and
   * dropped when the state is back in navigation. Cost: one cell value read when editing starts or moves.
   */
  #trackEditBaseline(state: TreeGridState<RowID, CellID>): void {
    const id = state.editMode === 'editing' ? state.cursor.current : null
    if (id === null) this.#editBaseline = null
    else if (this.#editBaseline?.id !== id) this.#editBaseline = Object.freeze({ id, value: this.#getCellValue(id) })
  }

  #applyEffects(effects: readonly TreeGridEffect<CellID>[]): void {
    for (const effect of effects) {
      if (effect.type === 'begin-cell-edit') {
        this.#editBaseline = Object.freeze({
          id: effect.id,
          value: this.#getCellValue(effect.id),
        })
      } else if (effect.type === 'cancel-cell-edit') {
        if (this.#editBaseline?.id === effect.id) {
          this.#setCellValue(effect.id, this.#editBaseline.value)
        }
        this.#editBaseline = null
      } else if (effect.type === 'commit-cell-edit') {
        this.#editBaseline = null
      }
    }
  }
}

const treeGridEditorLabels = /* @__PURE__ */ new WeakMap<HTMLElement, string>()

class DOMTreeGridController<RowID extends StableID, CellID extends StableID>
  implements TreeGridController<RowID, CellID> {
  public readonly model: TreeGridModel<RowID, CellID>
  readonly #valueControlled: boolean
  readonly #expandedControlled: boolean
  readonly #highlightControlled: boolean
  readonly #editModeControlled: boolean
  readonly #runtime: SemanticController<TreeGridState<RowID, CellID>, TreeGridEvent<RowID, CellID>, TreeGridEffect<CellID>>

  public constructor(
    options: TreeGridControllerOptions<RowID, CellID>,
    runtime: SemanticController<TreeGridState<RowID, CellID>, TreeGridEvent<RowID, CellID>, TreeGridEffect<CellID>>,
  ) {
    this.model = options.model
    this.#valueControlled = options.value !== undefined
    this.#expandedControlled = options.expandedValue !== undefined
    this.#highlightControlled = options.highlightedValue !== undefined
    this.#editModeControlled = options.editMode !== undefined
    this.#runtime = runtime
  }

  public getSnapshot(): RevisionSnapshot<TreeGridState<RowID, CellID>> {
    return this.#runtime.getSnapshot()
  }

  public syncControlledValues(
    values: TreeGridControlledValues<RowID, CellID>,
  ): Result<RevisionSnapshot<TreeGridState<RowID, CellID>>> {
    const error = controlledInputError(
      this.#valueControlled,
      this.#expandedControlled,
      this.#highlightControlled,
      this.#editModeControlled,
      values,
    )
    if (error !== null) return { ok: false, error }
    const selected = this.#valueControlled
      ? (values.value as CellID | null)
      : selectedValue(this.#runtime.getSnapshot().state)
    const state = tryCreateTreeGridState(this.model, {
      selected: selected === null ? [] : [selected],
      anchor: this.#valueControlled ? selected : this.#runtime.getSnapshot().state.selection.anchor,
      expanded: this.#expandedControlled
        ? (values.expandedValue as readonly RowID[])
        : this.#runtime.getSnapshot().state.expansion.ids,
      current: this.#highlightControlled
        ? (values.highlightedValue as CellID | null)
        : this.#runtime.getSnapshot().state.cursor.current,
      editMode: this.#editModeControlled
        ? (values.editMode as TreeGridEditMode)
        : this.#runtime.getSnapshot().state.editMode,
    })
    return this.#runtime.replace(state)
  }

  public handleKeyboardInput(
    input: KeyboardInput,
    expectedRevision = this.#runtime.getSnapshot().revision,
  ): RevisionResult<TreeGridState<RowID, CellID>, TreeGridEffect<CellID>> {
    const event = toTreeGridEvent<RowID, CellID>(input, this.#runtime.getSnapshot().state.editMode)
    if (event === null) {
      return this.#runtime.reject('unsupported-dom-key', 'DOM keyboard input does not map to a tree-grid semantic event.', { key: input.key })
    }
    return this.handleEvent(event, expectedRevision)
  }

  public handleEvent(
    event: TreeGridEvent<RowID, CellID>,
    expectedRevision = this.#runtime.getSnapshot().revision,
  ): RevisionResult<TreeGridState<RowID, CellID>, TreeGridEffect<CellID>> {
    return this.#runtime.handle(event, expectedRevision)
  }
}

function treeGridNotifiers<RowID extends StableID, CellID extends StableID>(
  options: TreeGridControllerOptions<RowID, CellID>,
): readonly ((previous: TreeGridState<RowID, CellID>, proposed: TreeGridState<RowID, CellID>) => void)[] {
  return Object.freeze([
    (previous, proposed) => {
      const previousValue = selectedValue(previous)
      const value = selectedValue(proposed)
      if (previousValue !== value) options.onValueChange?.(Object.freeze({ value, previousValue }))
    },
    (previous, proposed) => {
      if (!sameIDs(previous.expansion.ids, proposed.expansion.ids)) {
        options.onExpandedValueChange?.(Object.freeze({ value: proposed.expansion.ids, previousValue: previous.expansion.ids }))
      }
    },
    (previous, proposed) => {
      if (previous.cursor.current !== proposed.cursor.current) {
        options.onHighlightedValueChange?.(Object.freeze({ value: proposed.cursor.current, previousValue: previous.cursor.current }))
      }
    },
    (previous, proposed) => {
      if (previous.editMode !== proposed.editMode) {
        options.onEditModeChange?.(Object.freeze({ value: proposed.editMode, previousValue: previous.editMode }))
      }
    },
  ])
}

function treeGridIntent<RowID extends StableID, CellID extends StableID>(
  event: TreeGridEvent<RowID, CellID>,
): 'navigate' | 'mutate' {
  const type = typeof event === 'object' ? event.type : event
  return type === 'select' || type === 'start-edit' || type === 'commit-edit' || type === 'cancel-edit'
    ? 'mutate'
    : 'navigate'
}

function controlledState<RowID extends StableID, CellID extends StableID>(
  model: TreeGridModel<RowID, CellID>,
  previous: TreeGridState<RowID, CellID>,
  proposed: TreeGridState<RowID, CellID>,
  valueControlled: boolean,
  expandedControlled: boolean,
  highlightControlled: boolean,
  editModeControlled: boolean,
): Result<TreeGridState<RowID, CellID>> {
  return tryCreateTreeGridState(model, {
    selected: valueControlled ? previous.selection.selected : proposed.selection.selected,
    anchor: valueControlled ? previous.selection.anchor : proposed.selection.anchor,
    expanded: expandedControlled ? previous.expansion.ids : proposed.expansion.ids,
    current: highlightControlled ? previous.cursor.current : proposed.cursor.current,
    editMode: editModeControlled ? previous.editMode : proposed.editMode,
  })
}

function selectedValue<RowID extends StableID, CellID extends StableID>(
  state: TreeGridState<RowID, CellID>,
): CellID | null {
  return state.selection.selected[0] ?? null
}

function controlledInputError<RowID extends StableID, CellID extends StableID>(
  valueControlled: boolean,
  expandedControlled: boolean,
  highlightControlled: boolean,
  editModeControlled: boolean,
  values: TreeGridControlledValues<RowID, CellID>,
): SectileError | null {
  return fieldError(valueControlled, values.value !== undefined, 'value', 'tree-grid selection')
    ?? fieldError(
      expandedControlled,
      values.expandedValue !== undefined,
      'expanded-value',
      'tree-grid expansion',
    )
    ?? fieldError(
      highlightControlled,
      values.highlightedValue !== undefined,
      'highlighted-value',
      'tree-grid highlight',
    )
    ?? fieldError(
      editModeControlled,
      values.editMode !== undefined,
      'edit-mode',
      'tree-grid edit mode',
    )
}

function sameIDs<ID extends StableID>(left: readonly ID[], right: readonly ID[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index])
}
