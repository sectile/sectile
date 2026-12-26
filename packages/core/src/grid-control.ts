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
import {
  applyGridEvent,
  gridIntent,
  reconcileGridState,
  synchronizeGridState,
  tryCreateGridState,
  type GridCommand,
  type GridEditMode,
  type GridEvent,
  type GridState,
} from './internal/composites/grid-control.composite.js'
import {
  createConfiguredController,
  type ConfiguredController,
  type ControlHost,
  type OwnerPresence,
} from './owned-controller.js'
import type { Result, StableID } from './shared.js'
import type { Grid } from './structures/grid.js'

export {
  applyGridEvent,
  createGridState,
  gridIntent,
  tryCreateGridState,
  type GridCommand,
  type GridEdgeEvent,
  type GridEditLeave,
  type GridEditMode,
  type GridEvent,
  type GridPolicies,
  type GridState,
  type GridStateInput,
  type GridUpdate,
} from './internal/composites/grid-control.composite.js'

export type { CursorState } from './internal/state/cursor.state.js'
export type { SelectionState } from './internal/state/selection.state.js'
export type { Grid } from './structures/grid.js'
export type { Result, StableID } from './shared.js'

/** The cells of a grid and the rules for them. */
export interface GridConfiguration<ID extends StableID = StableID> extends CellRules<NoInfer<ID>> {
  readonly grid: Grid<ID>
}

export interface GridControllerOptions<ID extends StableID = StableID> extends GridConfiguration<ID>, CellValueOptions<NoInfer<ID>> {
  readonly onValueChange?: (value: NoInfer<ID> | null) => void
  readonly onHighlightedValueChange?: (value: NoInfer<ID> | null) => void
  readonly onEditModeChange?: (mode: GridEditMode) => void
  /** Runs once an edit has started in the cell. */
  readonly onEditStart?: (id: NoInfer<ID>) => void
  /** Runs once an edit has ended and its text is to be saved, also when the person went elsewhere. */
  readonly onEditCommit?: (id: NoInfer<ID>) => void
  /** Runs once an edit has ended and its text is to be dropped, also when the cell is gone. */
  readonly onEditCancel?: (id: NoInfer<ID>) => void
}

/** What the owner holds now. Each value is given exactly when the grid was created with it. */
export interface GridControlledValues<ID extends StableID = StableID> extends CellValues<ID>, OwnerPresence {}

/** A grid without a screen. */
export interface GridController<ID extends StableID, Input, Effect>
  extends ConfiguredController<GridConfiguration<ID>, GridState<ID>, GridEvent<ID>, Input, Effect, CellValues<ID>> {
  readonly grid: Grid<ID>
  /** Whether a person may use the cell now: it is in the grid, not disabled, and the grid is not either. */
  available(id: ID): boolean
}

export function createGridController<ID extends StableID, Input, Effect>(
  options: GridControllerOptions<ID>,
  host: ControlHost<Input, GridEvent<ID>, GridCommand<ID>, Effect, GridState<ID>>,
): Result<GridController<ID, Input, Effect>> {
  const controlled = cellControlledParts(options)
  const created = createConfiguredController({
    name: 'grid',
    prepare: ({ grid, ...rules }: GridConfiguration<ID>) => {
      const policies = cellPolicies(grid.domain(), rules)
      return policies.ok ? { ok: true, value: { grid, policies: policies.value } } : policies
    },
    create: ({ grid }) => tryCreateGridState(grid, cellStart(options)),
    values: cellOwnedValues<ID, GridState<ID>>(controlled, {
      value: (value) => { options.onValueChange?.(value) },
      highlightedValue: (value) => { options.onHighlightedValueChange?.(value) },
      editMode: (mode) => { options.onEditModeChange?.(mode) },
    }),
    apply: ({ grid, policies }, state: GridState<ID>, event: GridEvent<ID>) => applyGridEvent(grid, state, event, policies),
    reconcile: ({ grid }, previous, proposed) => ({ ok: true, value: reconcileGridState(grid, previous, proposed, controlled) }),
    synchronize: ({ grid, policies }, state, values) => synchronizeGridState(grid, state, cellOwnerInput(values), policies),
    intent: gridIntent,
    report: ({ type, id }) => {
      if (type === 'begin-edit') options.onEditStart?.(id)
      else if (type === 'commit-edit') options.onEditCommit?.(id)
      else if (type === 'cancel-edit') options.onEditCancel?.(id)
    },
  }, options, host)
  if (!created.ok) return created
  const { controller, setup } = created.value
  return { ok: true, value: Object.freeze({
    ...controller,
    get grid() { return setup().grid },
    available: (id: ID) => !controller.getInteraction().disabled && setup().grid.domain().contains(id) && setup().policies.eligible(id),
  }) }
}
