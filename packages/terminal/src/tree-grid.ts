import type { Result, StableID } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import {
  createTreeGridController as createCoreTreeGridController,
  tryCreateTreeGridModelFromRows,
  type TreeGridChange,
  type TreeGridCommand,
  type TreeGridConfiguration,
  type TreeGridControlledValues,
  type TreeGridController as CoreTreeGridController,
  type TreeGridControllerOptions,
  type TreeGridEditMode,
  type TreeGridEvent,
  type TreeGridModel,
  type TreeGridRowInput,
  type TreeGridState,
  type TreeGridText,
} from '@sectile/core/tree-grid'
import { unsupportedKey } from './choice/terminal-choice.js'
import {
  TerminalConfiguredControl,
  type TerminalConfiguredConnection,
  type TerminalControlOptions,
  type TerminalTransitionDetails,
} from './composite/terminal-control.js'
import { applyTerminalTextInput, type TerminalKeyboardInput } from './keyboard.js'

export type KeyboardInput = TerminalKeyboardInput
export type {
  TreeGridConfiguration,
  TreeGridControlledValues,
  TreeGridControllerOptions,
  TreeGridText,
} from '@sectile/core/tree-grid'

export type TreeGridEffect<CellID extends StableID = StableID> =
  | { readonly type: 'move-highlight' | 'begin-cell-edit' | 'commit-cell-edit'; readonly id: CellID }
  /** The reason is given when the cell itself is gone, so there is no place left to put its old text back. */
  | { readonly type: 'cancel-cell-edit'; readonly id: CellID; readonly reason?: 'cell-removed' }

export type TreeGridValueChangeDetails<CellID extends StableID = StableID> = TreeGridChange<CellID | null>
export type TreeGridExpandedChangeDetails<RowID extends StableID = StableID> = TreeGridChange<readonly RowID[]>
export type TreeGridHighlightChangeDetails<CellID extends StableID = StableID> = TreeGridChange<CellID | null>
export type TreeGridEditModeChangeDetails = TreeGridChange<TreeGridEditMode>

type Handler<
  RowID extends StableID, CellID extends StableID, Name extends keyof TreeGridControllerOptions<RowID, CellID>,
> = NonNullable<TreeGridControllerOptions<RowID, CellID>[Name]>
export type TreeGridControllerValueChangeHandler<RowID extends StableID = StableID, CellID extends StableID = StableID> = Handler<RowID, CellID, 'onValueChange'>
export type TreeGridControllerExpandedValuesChangeHandler<RowID extends StableID = StableID, CellID extends StableID = StableID> = Handler<RowID, CellID, 'onExpandedValuesChange'>
export type TreeGridControllerHighlightedValueChangeHandler<RowID extends StableID = StableID, CellID extends StableID = StableID> = Handler<RowID, CellID, 'onHighlightedValueChange'>
export type TreeGridControllerEditModeChangeHandler<RowID extends StableID = StableID, CellID extends StableID = StableID> = Handler<RowID, CellID, 'onEditModeChange'>
export type TreeGridControllerCellValueResolver<RowID extends StableID = StableID, CellID extends StableID = StableID> = Handler<RowID, CellID, 'getCellValue'>
export type TreeGridControllerCellValueSetter<RowID extends StableID = StableID, CellID extends StableID = StableID> = Handler<RowID, CellID, 'setCellValue'>

export interface TreeGridController<RowID extends StableID = StableID, CellID extends StableID = StableID>
  extends CoreTreeGridController<RowID, CellID, KeyboardInput, TreeGridEffect<CellID>> {
  /** The text of the cells, which the keys of an edit write to. */
  readonly text: TreeGridText<CellID>
}

export interface TreeGridTransitionDetails<RowID extends StableID = StableID, CellID extends StableID = StableID>
  extends TerminalTransitionDetails<TreeGridEvent<RowID, CellID>, TreeGridState<RowID, CellID>, TreeGridEffect<CellID>> {}

export interface TreeGridConnectionOptions<RowID extends StableID = StableID, CellID extends StableID = StableID>
  extends TerminalControlOptions<
    TreeGridEvent<RowID, CellID>, TreeGridState<RowID, CellID>, TreeGridEffect<CellID>, TreeGridController<RowID, CellID>
  > {}

export type TreeGridConnectionTransitionHandler<RowID extends StableID = StableID, CellID extends StableID = StableID> = NonNullable<TreeGridConnectionOptions<RowID, CellID>['onTransition']>
export type TreeGridConnectionUpdateHandler<RowID extends StableID = StableID, CellID extends StableID = StableID> = NonNullable<TreeGridConnectionOptions<RowID, CellID>['onUpdate']>

export interface TreeGridConnection<RowID extends StableID = StableID, CellID extends StableID = StableID>
  extends TerminalConfiguredConnection<
    TreeGridEvent<RowID, CellID>, TreeGridState<RowID, CellID>,
    TreeGridConfiguration<RowID, CellID>, TreeGridControlledValues<RowID, CellID>
  > {
  readonly model: TreeGridModel<RowID, CellID>
}

/** With `getCellValue` and `setCellValue` a tree grid writes what is typed in an edit to its cell. */
export type TreeGridOptions<RowID extends StableID = StableID, CellID extends StableID = StableID> =
  & Omit<TreeGridControllerOptions<RowID, CellID>, 'model'>
  & Omit<TreeGridConnectionOptions<RowID, CellID>, 'controller'>
  & { readonly rows: readonly TreeGridRowInput<RowID, CellID>[] }

export function createTreeGridController<RowID extends StableID, CellID extends StableID>(
  options: TreeGridControllerOptions<RowID, CellID>,
): Result<TreeGridController<RowID, CellID>> {
  const controller = createCoreTreeGridController<RowID, CellID, KeyboardInput, TreeGridEffect<CellID>>(options, {
    toEvent: (input, state) => toTreeGridEvent<RowID, CellID>(input, state.editMode),
    toEffect: toTreeGridEffect,
    unsupported: unsupportedKey,
  })
  if (!controller.ok) return controller
  const { getCellValue, setCellValue } = options
  const text: TreeGridText<CellID> = Object.freeze({
    ...(getCellValue === undefined ? {} : { getCellValue }),
    ...(setCellValue === undefined ? {} : { setCellValue }),
  })
  // The model is read anew each time, so it cannot be copied with a spread.
  const properties = Object.getOwnPropertyDescriptors(controller.value)
  return { ok: true, value: Object.freeze(Object.defineProperties({}, {
    ...properties, text: { value: text, enumerable: true },
  })) as TreeGridController<RowID, CellID> }
}

/** Connects a tree grid to the keys of a terminal. */
export function connectTreeGrid<RowID extends StableID, CellID extends StableID>(
  options: TreeGridConnectionOptions<RowID, CellID>,
): TreeGridConnection<RowID, CellID> {
  return new TerminalTreeGrid(options)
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
  { key, altKey, ctrlKey }: KeyboardInput,
  editMode: TreeGridEditMode = 'navigation',
): Extract<TreeGridEvent<RowID, CellID>, string> | null {
  if (editMode === 'editing') {
    if (altKey === true || ctrlKey === true) return null
    return key === 'enter' ? 'commit-edit' : key === 'escape' ? 'cancel-edit' : null
  }
  if (altKey === true) return ctrlKey === true ? null : key === 'right' ? 'expand' : key === 'left' ? 'collapse' : null
  if (key === 'home') return ctrlKey === true ? 'first' : 'row-start'
  if (key === 'end') return ctrlKey === true ? 'last' : 'row-end'
  if (ctrlKey === true) return null
  if (key === 'left' || key === 'right' || key === 'up' || key === 'down') return key
  if (key === 'expand' || key === 'o') return 'expand'
  if (key === 'collapse' || key === 'c') return 'collapse'
  if (key === 'space') return 'select'
  return key === 'enter' || key === 'edit' ? 'start-edit' : null
}

export function toTreeGridEffect<CellID extends StableID>(command: TreeGridCommand<CellID>): TreeGridEffect<CellID> {
  if (command.type === 'cancel-edit') {
    return Object.freeze({
      type: 'cancel-cell-edit', id: command.id, ...(command.reason === undefined ? {} : { reason: command.reason }),
    })
  }
  return Object.freeze({
    type: command.type === 'focus' ? 'move-highlight' : command.type === 'begin-edit' ? 'begin-cell-edit' : 'commit-cell-edit',
    id: command.id,
  })
}

class TerminalTreeGrid<RowID extends StableID, CellID extends StableID> extends TerminalConfiguredControl<
  TreeGridEvent<RowID, CellID>, TreeGridState<RowID, CellID>, TreeGridEffect<CellID>,
  TreeGridConfiguration<RowID, CellID>, TreeGridControlledValues<RowID, CellID>, TreeGridController<RowID, CellID>
> implements TreeGridConnection<RowID, CellID> {
  readonly #onUpdate: (() => void) | undefined

  public constructor(options: TreeGridConnectionOptions<RowID, CellID>) {
    super(options, (input, state) => toTreeGridEvent<RowID, CellID>(input, state.editMode))
    this.#onUpdate = options.onUpdate
  }

  public get model(): TreeGridModel<RowID, CellID> { return this.controller.model }

  public override handleKeyboardInput(input: KeyboardInput): boolean {
    return this.#type(input) ?? super.handleKeyboardInput(input)
  }

  /** Whether the key wrote to the cell that is being edited, or null for a key that writes nothing there. */
  #type(input: KeyboardInput): boolean | null {
    const { cursor: { current }, editMode } = this.getSnapshot().state
    const { getCellValue, setCellValue } = this.controller.text
    if (editMode !== 'editing' || current === null || getCellValue === undefined || setCellValue === undefined) return null
    const { disabled, readOnly } = this.controller.getInteraction()
    if (disabled || readOnly) return null
    const value = applyTerminalTextInput(getCellValue(current), input)
    if (value === null) return null
    setCellValue(current, value)
    this.#onUpdate?.()
    return true
  }
}
