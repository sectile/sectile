import {
  cellControlledParts,
  cellOwnedValues,
  cellOwnerInput,
  cellPolicies,
  cellStart,
  type CellRules,
  type CellValueOptions,
  type CellValues,
} from './cell-controller.js'
import { sameStableIDOrder } from './identity.js'
import {
  createConfiguredController,
  type ConfiguredController,
  type ControlHost,
  type OwnedValues,
  type OwnerPresence,
} from './owned-controller.js'
import { unwrap } from './result.js'
import type { Result, StableID } from './shared.js'
import { tryCreateGrid, type GridOptions } from './structures/grid.js'
import type { Sequence } from './structures/sequence.js'
import { tryCreateTree, type TreeOptions } from './structures/tree.js'
import {
  applyTreeGridEvent,
  reconcileTreeGridState,
  synchronizeTreeGridState,
  treeGridIntent,
  tryCreateTreeGridModel,
  tryCreateTreeGridState,
  visibleTreeGridRows,
  type TreeGridCommand,
  type TreeGridEditMode,
  type TreeGridEvent,
  type TreeGridModel,
  type TreeGridState,
} from './internal/composites/tree-grid.composite.js'

export interface TreeGridRowInput<
  RowID extends StableID = StableID,
  CellID extends StableID = StableID,
> {
  readonly id: RowID
  readonly parentID: RowID | null
  readonly cells: readonly (CellID | null)[]
}

export interface TreeGridModelOptions extends TreeOptions {
  /** The limits of the cells. As many rows are allowed as the tree may hold, unless `maxRows` says otherwise. */
  readonly grid?: GridOptions
}

export function createTreeGridModelFromRows<
  RowID extends StableID,
  CellID extends StableID,
>(
  rows: readonly TreeGridRowInput<RowID, CellID>[],
  options: TreeGridModelOptions = {},
): TreeGridModel<RowID, CellID> {
  return unwrap(tryCreateTreeGridModelFromRows(rows, options))
}

/**
 * Builds the tree and the cells of a tree grid from its rows. Rows may be given in any order: the model puts each row
 * after its parent, and keeps the given order among the rows of one parent.
 */
export function tryCreateTreeGridModelFromRows<
  RowID extends StableID,
  CellID extends StableID,
>(
  rows: readonly TreeGridRowInput<RowID, CellID>[],
  options: TreeGridModelOptions = {},
): Result<TreeGridModel<RowID, CellID>> {
  const { grid: gridOptions, ...treeOptions } = options
  const tree = tryCreateTree(rows, treeOptions)
  if (!tree.ok) return tree
  const order = tree.value.preorder()
  const cells = new Map(rows.map((row) => [row.id, row.cells]))
  const grid = tryCreateGrid(order.ids.map((id) => cells.get(id)!), { maxRows: order.maxItems, ...gridOptions })
  if (!grid.ok) return grid
  return tryCreateTreeGridModel(tree.value, grid.value, order.ids)
}

/** The rows and cells of a tree grid and the rules for them. */
export interface TreeGridConfiguration<
  RowID extends StableID = StableID,
  CellID extends StableID = StableID,
> extends CellRules<NoInfer<CellID>> {
  readonly model: TreeGridModel<RowID, CellID>
}

/**
 * The text of the cells. A tree grid that is given both functions puts the text from before an edit back when the edit
 * is cancelled, whoever wrote to the cell meanwhile.
 */
export interface TreeGridText<CellID extends StableID = StableID> {
  readonly getCellValue?: (id: CellID) => string
  readonly setCellValue?: (id: CellID, value: string) => void
}

export interface TreeGridChange<Value> {
  readonly value: Value
  readonly previousValue: Value
}

export interface TreeGridControllerOptions<
  RowID extends StableID = StableID,
  CellID extends StableID = StableID,
> extends TreeGridConfiguration<RowID, CellID>, CellValueOptions<NoInfer<CellID>>, TreeGridText<NoInfer<CellID>> {
  readonly expandedValues?: readonly NoInfer<RowID>[]
  readonly defaultExpandedValues?: readonly NoInfer<RowID>[]
  readonly onValueChange?: (change: TreeGridChange<NoInfer<CellID> | null>) => void
  readonly onExpandedValuesChange?: (change: TreeGridChange<readonly NoInfer<RowID>[]>) => void
  readonly onHighlightedValueChange?: (change: TreeGridChange<NoInfer<CellID> | null>) => void
  readonly onEditModeChange?: (change: TreeGridChange<TreeGridEditMode>) => void
}

/** The values that the owner of a tree grid may hold. */
export interface TreeGridValues<
  RowID extends StableID = StableID,
  CellID extends StableID = StableID,
> extends CellValues<CellID> {
  readonly expandedValues?: readonly RowID[]
}

/** What the owner holds now. Each value is given exactly when the tree grid was created with it. */
export interface TreeGridControlledValues<
  RowID extends StableID = StableID,
  CellID extends StableID = StableID,
> extends TreeGridValues<RowID, CellID>, OwnerPresence {}

/** A tree grid without a screen. */
export interface TreeGridController<RowID extends StableID, CellID extends StableID, Input, Effect>
  extends ConfiguredController<
    TreeGridConfiguration<RowID, CellID>,
    TreeGridState<RowID, CellID>,
    TreeGridEvent<RowID, CellID>,
    Input,
    Effect,
    TreeGridValues<RowID, CellID>
  > {
  readonly model: TreeGridModel<RowID, CellID>
  /** The rows that are shown now, in the order of the tree. */
  rows(): Sequence<RowID>
  /** Whether a person may use the cell now: its row is shown, it is not disabled, and the tree grid is not either. */
  available(id: CellID): boolean
}

export function createTreeGridController<RowID extends StableID, CellID extends StableID, Input, Effect>(
  options: TreeGridControllerOptions<RowID, CellID>,
  host: ControlHost<Input, TreeGridEvent<RowID, CellID>, TreeGridCommand<CellID>, Effect, TreeGridState<RowID, CellID>>,
): Result<TreeGridController<RowID, CellID, Input, Effect>> {
  type State = TreeGridState<RowID, CellID>
  const controlled = { ...cellControlledParts(options), expanded: options.expandedValues !== undefined }
  const { value, highlightedValue, editMode } = cellOwnedValues<CellID, State>(controlled, {
    value: (next, previousValue) => { options.onValueChange?.(Object.freeze({ value: next, previousValue })) },
    highlightedValue: (next, previousValue) => { options.onHighlightedValueChange?.(Object.freeze({ value: next, previousValue })) },
    editMode: (next, previousValue) => { options.onEditModeChange?.(Object.freeze({ value: next, previousValue })) },
  })
  const values: OwnedValues<State, TreeGridValues<RowID, CellID>> = {
    value,
    expandedValues: {
      controlled: controlled.expanded,
      read: (state) => state.expansion.ids,
      same: sameStableIDOrder,
      notify: (next, previousValue) => { options.onExpandedValuesChange?.(Object.freeze({ value: next, previousValue })) },
    },
    highlightedValue,
    editMode,
  }
  const text = createEditText(options)
  const created = createConfiguredController({
    name: 'tree grid',
    prepare: ({ model, ...rules }: TreeGridConfiguration<RowID, CellID>) => {
      const policies = cellPolicies(model.grid.domain(), rules)
      return policies.ok ? { ok: true, value: { model, policies: policies.value } } : policies
    },
    create: ({ model, policies }) => {
      const { defaultExpandedValues = [], expandedValues: expanded = defaultExpandedValues } = options
      const start = { ...cellStart(options), expanded }, created = tryCreateTreeGridState(model, start)
      if (created.ok || created.error.code !== 'tree-grid-cursor-hidden') return created
      // A cursor in a row that is closed from the start goes where it would go if the owner closed the row.
      const { current, editMode: mode, ...rest } = start, base = tryCreateTreeGridState(model, rest)
      const placed = base.ok ? synchronizeTreeGridState(model, base.value, { current, editMode: mode }, policies) : base
      return placed.ok ? { ok: true, value: placed.value.state } : placed
    },
    values,
    apply: ({ model, policies }, state: State, event: TreeGridEvent<RowID, CellID>) => applyTreeGridEvent(model, state, event, policies),
    reconcile: ({ model }, previous, proposed) => ({ ok: true, value: reconcileTreeGridState(model, previous, proposed, controlled) }),
    synchronize: ({ model, policies }, state, { expandedValues, ...cells }) => synchronizeTreeGridState(model, state, {
      ...cellOwnerInput(cells),
      ...(expandedValues === undefined ? {} : { expanded: expandedValues }),
    }, policies),
    intent: treeGridIntent,
    execute: text.execute,
  }, options, host)
  if (!created.ok) return created
  const { controller, setup } = created.value
  const rows = (): Sequence<RowID> => visibleTreeGridRows(setup().model, controller.getSnapshot().state)
  const settling = <Input extends readonly unknown[], Output>(step: (...input: Input) => Output) => (...input: Input): Output => {
    try { return step(...input) }
    finally { text.settle(controller.getSnapshot().state) }
  }
  text.settle(controller.getSnapshot().state)
  return { ok: true, value: Object.freeze({
    ...controller,
    handleEvent: settling(controller.handleEvent),
    handleKeyboardInput: settling(controller.handleKeyboardInput),
    syncControlledValues: settling(controller.syncControlledValues),
    configure: settling(controller.configure),
    get model() { return setup().model },
    rows,
    available: (id: CellID) => {
      const { model, policies } = setup(), row = model.rowOfCell(id)
      return !controller.getInteraction().disabled && row !== null && rows().contains(row) && policies.eligible(id)
    },
  }) }
}

/** Keeps the text that a cell had before its edit for as long as the edit is open. */
function createEditText<CellID extends StableID>({ getCellValue, setCellValue }: TreeGridText<CellID>): {
  readonly execute: (command: TreeGridCommand<CellID>) => void
  /** Takes the state that is in place once a change has been published and answered. */
  readonly settle: (state: TreeGridState<StableID, CellID>) => void
} {
  let before: { readonly id: CellID; readonly value: string } | null = null
  const keep = (id: CellID): void => {
    if (getCellValue !== undefined) before = { id, value: getCellValue(id) }
  }
  return {
    execute: (command) => {
      if (command.type === 'begin-edit') keep(command.id)
      // The text of a cell that is gone has nowhere to go back to.
      if (command.type !== 'cancel-edit' || command.reason === 'cell-removed' || before?.id !== command.id) return
      setCellValue?.(before.id, before.value)
    },
    settle: ({ cursor: { current }, editMode }) => {
      if (editMode !== 'editing' || current === null) before = null
      else if (before?.id !== current) keep(current)
    },
  }
}

export {
  applyTreeGridEvent,
  createTreeGridModel,
  createTreeGridState,
  treeGridIntent,
  type TreeGridCommand,
  type TreeGridEditLeave,
  type TreeGridEditMode,
  type TreeGridEvent,
  type TreeGridModel,
  type TreeGridPolicies,
  type TreeGridState,
  type TreeGridStateInput,
  type TreeGridUpdate,
} from './internal/composites/tree-grid.composite.js'

export type { CursorState } from './internal/state/cursor.state.js'
export type { ExpansionState } from './internal/state/expansion.state.js'
export type { SelectionState } from './internal/state/selection.state.js'
export { tryCreateTreeGridModel } from './internal/composites/tree-grid.composite.js'
export { tryCreateTreeGridState } from './internal/composites/tree-grid.composite.js'
