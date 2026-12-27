import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import type { Result, StableID } from '@sectile/core'
import { unwrap } from '@sectile/core/result'
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision'
import {
  createTreeGridController as createCoreTreeGridController,
  tryCreateTreeGridModelFromRows,
  type TreeGridChange,
  type TreeGridCommand,
  type TreeGridConfiguration as CoreTreeGridConfiguration,
  type TreeGridControlledValues,
  type TreeGridController as CoreTreeGridController,
  type TreeGridControllerOptions as CoreTreeGridControllerOptions,
  type TreeGridEditMode,
  type TreeGridEvent,
  type TreeGridModel,
  type TreeGridRowInput,
  type TreeGridState,
  type TreeGridText,
} from '@sectile/core/tree-grid'
import { createPageCells } from './composite/cell-edit.js'
import { DOMCompositeHost, type HostAttributes } from './composite/composite-host.js'
import { directionOf, readArrow, type PageConfiguration, type PageController } from './composite/reading-direction.js'
import {
  projectAccessibleLabel,
  setDisclosureAccessibility,
  setInteractionAttributes,
  writeAttributes,
} from './interaction/interaction.attributes.js'
import {
  unsupportedKey,
  type KeyboardInput as PlainKeyboardInput,
  type ReadingDirection,
} from './interaction/keyboard.js'
import { ConnectionListeners } from './internal/connection-listeners.js'
import { focusedElementOf } from './internal/focus-loss.js'

export {
  getDisclosureAccessibilityAttributes,
  type DisclosureAccessibilityAttributes,
  type DisclosureAccessibilityOptions,
} from './interaction/interaction.attributes.js'
export type {
  TreeGridControlledValues,
  TreeGridEditLeave,
  TreeGridEditMode,
  TreeGridPolicies,
  TreeGridRowInput,
  TreeGridText,
} from '@sectile/core/tree-grid'

export interface KeyboardInput extends PlainKeyboardInput {
  readonly isComposing?: boolean
}

export type TreeGridEffect<CellID extends StableID = StableID> =
  | { readonly type: 'focus-element' | 'begin-cell-edit' | 'commit-cell-edit'; readonly id: CellID }
  /** The reason is given when the cell itself is gone, so there is no place left to put its old text back. */
  | { readonly type: 'cancel-cell-edit'; readonly id: CellID; readonly reason?: 'cell-removed' }

export type TreeGridValueChangeDetails<CellID extends StableID = StableID> = TreeGridChange<CellID | null>
export type TreeGridExpandedChangeDetails<RowID extends StableID = StableID> = TreeGridChange<readonly RowID[]>
export type TreeGridHighlightChangeDetails<CellID extends StableID = StableID> = TreeGridChange<CellID | null>
export type TreeGridEditModeChangeDetails = TreeGridChange<TreeGridEditMode>

/** The rows and cells of a tree grid, the rules for them and the reading direction, which the arrows follow. */
export interface TreeGridConfiguration<RowID extends StableID = StableID, CellID extends StableID = StableID>
  extends CoreTreeGridConfiguration<RowID, CellID>, PageConfiguration {}

/** With `getCellValue` and `setCellValue` a tree grid fills its editors and saves what is typed in them. */
export interface TreeGridControllerOptions<RowID extends StableID = StableID, CellID extends StableID = StableID>
  extends CoreTreeGridControllerOptions<RowID, CellID>, PageConfiguration {}

type Options<RowID extends StableID, CellID extends StableID> = TreeGridControllerOptions<RowID, CellID>
type Handler<
  RowID extends StableID, CellID extends StableID, Name extends keyof Options<RowID, CellID>,
> = NonNullable<Options<RowID, CellID>[Name]>
export type TreeGridControllerValueChangeHandler<RowID extends StableID = StableID, CellID extends StableID = StableID> = Handler<RowID, CellID, 'onValueChange'>
export type TreeGridControllerExpandedValuesChangeHandler<RowID extends StableID = StableID, CellID extends StableID = StableID> = Handler<RowID, CellID, 'onExpandedValuesChange'>
export type TreeGridControllerHighlightedValueChangeHandler<RowID extends StableID = StableID, CellID extends StableID = StableID> = Handler<RowID, CellID, 'onHighlightedValueChange'>
export type TreeGridControllerEditModeChangeHandler<RowID extends StableID = StableID, CellID extends StableID = StableID> = Handler<RowID, CellID, 'onEditModeChange'>
export type TreeGridControllerCellValueResolver<RowID extends StableID = StableID, CellID extends StableID = StableID> = Handler<RowID, CellID, 'getCellValue'>
export type TreeGridControllerCellValueSetter<RowID extends StableID = StableID, CellID extends StableID = StableID> = Handler<RowID, CellID, 'setCellValue'>

export interface TreeGridController<RowID extends StableID = StableID, CellID extends StableID = StableID>
  extends Omit<CoreTreeGridController<RowID, CellID, KeyboardInput, TreeGridEffect<CellID>>, 'configure'>,
    PageController<
      CoreTreeGridConfiguration<RowID, CellID>,
      TreeGridControlledValues<RowID, CellID>,
      RevisionSnapshot<TreeGridState<RowID, CellID>>
    > {
  /** The text of the cells, for the editors that are bound to them. */
  readonly text: TreeGridText<CellID>
}

export interface TreeGridTransitionDetails<RowID extends StableID = StableID, CellID extends StableID = StableID> {
  readonly event: TreeGridEvent<RowID, CellID>
  readonly result: RevisionResult<TreeGridState<RowID, CellID>, TreeGridEffect<CellID>>
}

export interface TreeGridConnectionOptions<RowID extends StableID = StableID, CellID extends StableID = StableID> {
  readonly controller: TreeGridController<RowID, CellID>
  readonly root: HTMLElement
  /** Tells of each event that a person or the application sent, also of one that was refused. */
  readonly onTransition?: (details: TreeGridTransitionDetails<RowID, CellID>) => void
  readonly onUpdate?: () => void
}

export type TreeGridConnectionTransitionHandler<RowID extends StableID = StableID, CellID extends StableID = StableID> = NonNullable<TreeGridConnectionOptions<RowID, CellID>['onTransition']>
export type TreeGridConnectionUpdateHandler<RowID extends StableID = StableID, CellID extends StableID = StableID> = NonNullable<TreeGridConnectionOptions<RowID, CellID>['onUpdate']>

/** What the page adds to the rows and columns that the tree grid knows. */
export interface TreeGridAttributes {
  /** Names the tree grid, unless its author did. */
  readonly label?: string
  /** How many rows of column headers stand above the rows of the tree. They count as rows of the grid. */
  readonly headerRows?: number
  /** How many columns there are, if that is more than the rows have cells. */
  readonly columnCount?: number
}

export interface TreeGridRootAttributesOptions {
  readonly rowCount: number
  readonly columnCount: number
  readonly label?: string
  readonly direction?: ReadingDirection
  readonly disabled?: boolean
  readonly readOnly?: boolean
  /** Whether the current cell exists and can receive focus; otherwise the root is the Tab entry. */
  readonly currentAvailable: boolean
}

export interface TreeGridRowAttributesOptions {
  /** One-based position among the rows that are shown, or nothing for a row that is hidden. */
  readonly rowIndex?: number
  /** One-based. */
  readonly level: number
  /** Whether the branch of the row is open, or nothing for a row without children. */
  readonly expanded?: boolean
}

export interface TreeGridCellAttributesOptions {
  /** One-based column index. */
  readonly columnIndex: number
  readonly selected: boolean
  readonly current: boolean
  /** Whether the cell cannot be used, by itself or because the whole tree grid is disabled. */
  readonly disabled?: boolean
}

/** Accessibility attributes the tree-grid connection projects on its root, for server rendering and hydration. */
export function getTreeGridRootAttributes(options: TreeGridRootAttributesOptions): HostAttributes {
  return Object.freeze({
    role: 'treegrid', 'aria-rowcount': String(options.rowCount), 'aria-colcount': String(options.columnCount),
    'aria-label': options.label,
    'aria-disabled': options.disabled === true ? 'true' : undefined,
    'aria-readonly': options.readOnly === true ? 'true' : undefined,
    dir: options.direction,
    tabindex: options.disabled !== true && !options.currentAvailable ? 0 : -1,
  })
}

/** Accessibility attributes the tree-grid connection projects on one row, for server rendering and hydration. */
export function getTreeGridRowAttributes(options: TreeGridRowAttributesOptions): HostAttributes {
  return Object.freeze({
    role: 'row', 'aria-rowindex': options.rowIndex === undefined ? undefined : String(options.rowIndex),
    'aria-level': String(options.level),
    'aria-expanded': options.expanded === undefined ? undefined : String(options.expanded),
  })
}

/** Accessibility attributes the tree-grid connection projects on one cell, for server rendering and hydration. */
export function getTreeGridCellAttributes(options: TreeGridCellAttributesOptions): HostAttributes {
  return Object.freeze({
    role: 'gridcell', 'aria-colindex': String(options.columnIndex), 'aria-selected': String(options.selected),
    'aria-disabled': options.disabled === true ? 'true' : undefined,
    tabindex: options.current && options.disabled !== true ? 0 : -1,
  })
}

export interface TreeGridEditorOptions<CellID extends StableID = StableID> {
  readonly id: CellID
  readonly label?: string
}

export interface TreeGridConnection<RowID extends StableID = StableID, CellID extends StableID = StableID> {
  readonly model: TreeGridModel<RowID, CellID>
  getSnapshot(): RevisionSnapshot<TreeGridState<RowID, CellID>>
  syncControlledValues(values: TreeGridControlledValues<RowID, CellID>): Result<RevisionSnapshot<TreeGridState<RowID, CellID>>>
  /** Puts other rows and rules in the place of the old ones, together with the values that belong to them. */
  configure(
    configuration: TreeGridConfiguration<RowID, CellID>,
    values?: TreeGridControlledValues<RowID, CellID>,
  ): Result<RevisionSnapshot<TreeGridState<RowID, CellID>>>
  setGridAttributes(attributes: TreeGridAttributes): void
  /** Gives a row its element. Its place, its level and its branch are read from the rows. */
  setRowAttributes(element: HTMLElement, id: RowID): void
  releaseRow(element: HTMLElement, id: RowID): void
  setCellAttributes(element: HTMLElement, id: CellID): void
  releaseCell(element: HTMLElement, id: CellID): void
  setDisclosureAttributes(element: HTMLElement, id: RowID): void
  releaseDisclosure(element: HTMLElement, id: RowID): void
  /** Fills an input with the text of a cell and saves what is typed in it. Call it again after the text has changed. */
  bindEditor(element: HTMLInputElement, options: TreeGridEditorOptions<CellID>): void
  unbindEditor(element: HTMLInputElement): void
  handleEvent(event: TreeGridEvent<RowID, CellID>): boolean
  /** Whether the tree grid used the key, so the browser must not act on it as well. */
  handleKeyboardEvent(event: KeyboardEvent): boolean
  focusCurrent(options?: FocusOptions): void
  disconnect(): void
}

export type TreeGridOptions<RowID extends StableID = StableID, CellID extends StableID = StableID> =
  & Omit<TreeGridControllerOptions<RowID, CellID>, 'model'>
  & Omit<TreeGridConnectionOptions<RowID, CellID>, 'controller'>
  & { readonly rows: readonly TreeGridRowInput<RowID, CellID>[] }

export function createTreeGridController<RowID extends StableID, CellID extends StableID>(
  options: TreeGridControllerOptions<RowID, CellID>,
): Result<TreeGridController<RowID, CellID>> {
  const created = createPageCells<
    CellID, CoreTreeGridConfiguration<RowID, CellID>, TreeGridControllerOptions<RowID, CellID>,
    TreeGridControlledValues<RowID, CellID>, RevisionSnapshot<TreeGridState<RowID, CellID>>,
    CoreTreeGridController<RowID, CellID, KeyboardInput, TreeGridEffect<CellID>> & Pick<TreeGridController<RowID, CellID>, 'text'>
  >(options, (checked, direction) => {
    const controller = createCoreTreeGridController<RowID, CellID, KeyboardInput, TreeGridEffect<CellID>>(checked, {
      toEvent: (input, state) => toTreeGridEvent<RowID, CellID>(input, state.editMode, direction.current),
      toEffect: toTreeGridEffect,
      unsupported: unsupportedKey,
    })
    if (!controller.ok) return controller
    const { getCellValue, setCellValue } = options
    const text: TreeGridText<CellID> = {
      ...(getCellValue === undefined ? {} : { getCellValue }),
      ...(setCellValue === undefined ? {} : { setCellValue }),
    }
    return { ok: true, value: Object.defineProperties({}, {
      ...Object.getOwnPropertyDescriptors(controller.value),
      text: { value: Object.freeze(text), enumerable: true },
    }) as typeof controller.value & { readonly text: TreeGridText<CellID> } }
  })
  return created
}

/** Connects a tree grid to its elements. */
export function connectTreeGrid<RowID extends StableID, CellID extends StableID>(
  options: TreeGridConnectionOptions<RowID, CellID>,
): TreeGridConnection<RowID, CellID> {
  return new DOMTreeGrid(options)
}

export function createTreeGrid<RowID extends StableID, CellID extends StableID>(
  options: TreeGridOptions<RowID, CellID>,
): FacadeConnection<TreeGridConnection<RowID, CellID>> {
  return unwrap(tryCreateTreeGrid(options))
}

export function tryCreateTreeGrid<RowID extends StableID, CellID extends StableID>(
  options: TreeGridOptions<RowID, CellID>,
): Result<FacadeConnection<TreeGridConnection<RowID, CellID>>> {
  return createFacadeConnection(options, (connected: TreeGridOptions<RowID, CellID>): Result<TreeGridConnection<RowID, CellID>> => {
    const model = tryCreateTreeGridModelFromRows(connected.rows)
    if (!model.ok) return model
    const controller = createTreeGridController({ ...connected, model: model.value })
    return controller.ok ? { ok: true, value: connectTreeGrid({ ...connected, controller: controller.value }) } : controller
  })
}

export function toTreeGridEvent<RowID extends StableID = StableID, CellID extends StableID = StableID>(
  input: KeyboardInput,
  editMode: TreeGridEditMode = 'navigation',
  direction: ReadingDirection = 'ltr',
): Extract<TreeGridEvent<RowID, CellID>, string> | null {
  const { key } = input
  if (input.isComposing === true) return null
  const jump = input.ctrlKey === true || input.metaKey === true
  if (editMode === 'editing') {
    if (jump || input.altKey === true) return null
    return key === 'Enter' ? 'commit-edit' : key === 'Escape' ? 'cancel-edit' : null
  }
  const arrow = readArrow(key, direction)
  if (input.altKey === true) return jump || arrow === null ? null : arrow === 'right' ? 'expand' : 'collapse'
  if (key === 'Home') return jump ? 'first' : 'row-start'
  if (key === 'End') return jump ? 'last' : 'row-end'
  if (jump) return null
  if (key === 'ArrowUp') return 'up'
  if (key === 'ArrowDown') return 'down'
  if (key === ' ') return 'select'
  if (key === 'Enter' || key === 'F2') return 'start-edit'
  return arrow
}

export function toTreeGridEffect<CellID extends StableID>(command: TreeGridCommand<CellID>): TreeGridEffect<CellID> {
  const { id } = command
  if (command.type === 'cancel-edit') {
    return Object.freeze({ type: 'cancel-cell-edit', id, ...(command.reason === undefined ? {} : { reason: command.reason }) })
  }
  if (command.type === 'focus') return Object.freeze({ type: 'focus-element', id })
  return Object.freeze({ type: command.type === 'begin-edit' ? 'begin-cell-edit' : 'commit-cell-edit', id })
}

/** Two presses this close together open an edit. A page that draws the cell again between them gets no `dblclick`. */
const DOUBLE_PRESS = 500

class DOMTreeGrid<RowID extends StableID, CellID extends StableID> implements TreeGridConnection<RowID, CellID> {
  readonly #controller: TreeGridController<RowID, CellID>
  readonly #host: DOMCompositeHost<
    CellID, TreeGridState<RowID, CellID>, TreeGridEvent<RowID, CellID>, TreeGridEffect<CellID>,
    TreeGridConfiguration<RowID, CellID>, TreeGridControlledValues<RowID, CellID>, RowID, 'row' | 'disclosure'
  >
  readonly #editors = new Map<HTMLInputElement, TextEditor<CellID>>()
  readonly #grid: { attributes: TreeGridAttributes } = { attributes: {} }

  public constructor({ controller, root, onTransition, onUpdate }: TreeGridConnectionOptions<RowID, CellID>) {
    this.#controller = controller
    const grid = this.#grid
    const isExpanded = (row: RowID): boolean => controller.getSnapshot().state.expansion.has(row)
    let pressed: { readonly id: CellID; readonly time: number } | null = null
    this.#host = new DOMCompositeHost({
      root,
      controller,
      rootAttributes: () => getTreeGridRootAttributes({
        rowCount: controller.rows().size + (grid.attributes.headerRows ?? 0),
        columnCount: Math.max(controller.model.grid.columnCount, grid.attributes.columnCount ?? 0),
        currentAvailable: false, ...controller.getInteraction(), ...directionOf(controller),
      }),
      itemAttributes: (id, state) => {
        const position = controller.model.grid.positionOf(id)
        return position === null ? null : getTreeGridCellAttributes({
          columnIndex: position.column + 1, selected: state.selection.has(id), current: false,
          disabled: !controller.available(id) && (controller.getInteraction().disabled || this.#isShown(id)),
        })
      },
      // A row that opens or closes moves the rows after it as well.
      changed: (previous, state) => previous.expansion !== state.expansion
        ? null
        : previous.selection === state.selection ? [] : [...previous.selection.selected, ...state.selection.selected],
      parts: {
        row: { project: (element, row) => {
          const { tree } = controller.model, depth = tree.depthOf(row), index = controller.rows().indexOf(row)
          if (depth === null) return false
          writeAttributes(element, getTreeGridRowAttributes({
            level: depth + 1,
            ...(index === null ? {} : { rowIndex: index + 1 + (grid.attributes.headerRows ?? 0) }),
            ...(tree.isLeaf(row) === false ? { expanded: isExpanded(row) } : {}),
          }))
          return true
        } },
        disclosure: {
          project: (element, row) => {
            if (!controller.model.tree.has(row)) return false
            setDisclosureAccessibility(element, isExpanded(row), controller.getInteraction().disabled)
            return true
          },
          press: (id) => ({ type: 'set-expanded', id, open: !isExpanded(id) }),
        },
      },
      toEvent: (input, state) => toTreeGridEvent<RowID, CellID>(input, state.editMode, controller.direction),
      press: (id, { timeStamp: time }) => {
        const twice = pressed?.id === id && time - pressed.time <= DOUBLE_PRESS
        pressed = twice ? null : { id, time }
        return { type: twice ? 'start-edit' : 'select', id }
      },
      doublePress: (id, { cursor, editMode }) =>
        editMode === 'editing' && cursor.current === id ? null : { type: 'start-edit', id },
      enter: (id) => ({ type: 'focus', id }),
      start: 'down',
      leave: 'leave',
      onTransition,
      onUpdate,
    })
  }

  public get model(): TreeGridModel<RowID, CellID> { return this.#controller.model }
  public getSnapshot(): RevisionSnapshot<TreeGridState<RowID, CellID>> { return this.#host.getSnapshot() }
  public syncControlledValues(
    values: TreeGridControlledValues<RowID, CellID>,
  ): Result<RevisionSnapshot<TreeGridState<RowID, CellID>>> {
    return this.#host.syncControlledValues(values)
  }
  public configure(
    configuration: TreeGridConfiguration<RowID, CellID>,
    values?: TreeGridControlledValues<RowID, CellID>,
  ): Result<RevisionSnapshot<TreeGridState<RowID, CellID>>> {
    try { return this.#host.configure(configuration, values) }
    finally { for (const element of this.#editors.keys()) this.#projectEditor(element) }
  }
  public setGridAttributes(attributes: TreeGridAttributes): void {
    this.#grid.attributes = attributes
    this.#host.setLabel(attributes.label)
    this.#host.project()
  }
  public setRowAttributes(element: HTMLElement, id: RowID): void { this.#host.setPart('row', element, id) }
  public releaseRow(element: HTMLElement, id: RowID): void { this.#host.releasePart('row', element, id) }
  public setCellAttributes(element: HTMLElement, id: CellID): void { this.#host.setItem(element, id) }
  public releaseCell(element: HTMLElement, id: CellID): void { this.#host.releaseItem(id, element) }
  public setDisclosureAttributes(element: HTMLElement, id: RowID): void { this.#host.setPart('disclosure', element, id) }
  public releaseDisclosure(element: HTMLElement, id: RowID): void { this.#host.releasePart('disclosure', element, id) }

  public bindEditor(element: HTMLInputElement, { id, label }: TreeGridEditorOptions<CellID>): void {
    if (!this.#host.active) return
    this.#projectEditor(element)
    projectAccessibleLabel(element, EDITOR_LABELS, () => label ?? `Edit ${String(id)}`)
    const bound = this.#editors.get(element)
    if (bound?.id === id) { bound.fill(); return }
    bound?.disconnect()
    this.#editors.set(element, new TextEditor(element, id, {
      read: () => this.#controller.text.getCellValue?.(id),
      write: (value) => {
        const { available, getInteraction, text } = this.#controller
        if (available(id) && !getInteraction().readOnly) text.setCellValue?.(id, value)
      },
      commit: () => {
        const { cursor, editMode } = this.getSnapshot().state
        if (editMode === 'editing' && cursor.current === id) this.handleEvent('commit-edit')
      },
    }))
  }
  public unbindEditor(element: HTMLInputElement): void {
    this.#editors.get(element)?.disconnect()
    this.#editors.delete(element)
  }

  public handleEvent(event: TreeGridEvent<RowID, CellID>): boolean { return this.#host.handleEvent(event) }
  public handleKeyboardEvent(event: KeyboardEvent): boolean { return this.#host.handleKeyboardEvent(event) }
  public focusCurrent(options?: FocusOptions): void { this.#host.focusCurrent(options) }
  public disconnect(): void {
    this.#host.disconnect()
    for (const element of this.#editors.keys()) this.unbindEditor(element)
  }

  #isShown(id: CellID): boolean {
    const row = this.#controller.model.rowOfCell(id)
    return row !== null && this.#controller.rows().contains(row)
  }

  #projectEditor(element: HTMLInputElement): void {
    setInteractionAttributes(element, this.#controller.getInteraction(), true, true)
  }
}

const EDITOR_LABELS = /* @__PURE__ */ new WeakMap<HTMLElement, string>()

interface TextEditorHost {
  readonly read: () => string | undefined
  readonly write: (value: string) => void
  readonly commit: () => void
}

/** Keeps the text of a cell and the input that edits it the same, also while an input method composes the text. */
class TextEditor<CellID extends StableID> {
  public readonly id: CellID
  readonly #element: HTMLInputElement
  readonly #read: TextEditorHost['read']
  readonly #listeners = new ConnectionListeners()
  #composing = false
  /** Set once Enter ended a composition: its last text arrives only after the key. */
  #commits = false
  #commit: ReturnType<typeof setTimeout> | undefined

  public constructor(element: HTMLInputElement, id: CellID, { read, write, commit }: TextEditorHost) {
    this.id = id
    this.#element = element
    this.#read = read
    this.#write()
    this.#listeners.add(element, 'input', () => { write(element.value) })
    this.#listeners.add(element, 'compositionstart', () => {
      clearTimeout(this.#commit)
      this.#composing = true
      this.#commits = false
    })
    this.#listeners.add(element, 'keydown', (event) => { if (this.#composing && event.key === 'Enter') this.#commits = true })
    this.#listeners.add(element, 'compositionend', () => {
      this.#composing = false
      if (!this.#commits) return
      this.#commits = false
      this.#commit = setTimeout(commit, 0)
    })
  }

  /** Shows the text that the cell has now, unless a person is typing in the input. */
  public fill(): void {
    if (!this.#composing && focusedElementOf(this.#element) !== this.#element) this.#write()
  }

  public disconnect(): void {
    clearTimeout(this.#commit)
    this.#listeners.remove()
  }

  #write(): void {
    const value = this.#read()
    if (value !== undefined && this.#element.value !== value) this.#element.value = value
  }
}
