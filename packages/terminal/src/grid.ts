import type { Result, StableID } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { tryCreateGrid, type Grid, type GridOptions as StructureGridOptions } from '@sectile/core/grid'
import {
  createGridController,
  type GridCommand,
  type GridConfiguration,
  type GridControlledValues,
  type GridController,
  type GridControllerOptions,
  type GridEditMode,
  type GridEvent,
  type GridState,
} from '@sectile/core/grid-control'
import { unwrap } from '@sectile/core/result'
import { unsupportedKey } from './choice/terminal-choice.js'
import { TerminalConfiguredControl, type TerminalConfiguredConnection } from './composite/terminal-control.js'
import type { TerminalKeyboardInput } from './keyboard.js'

export type { GridConfiguration, GridControlledValues } from '@sectile/core/grid-control'

export interface GridOptions<ID extends StableID = StableID> extends StructureGridOptions, Omit<GridControllerOptions<ID>, 'grid'> {
  readonly rows: readonly (readonly (ID | null)[])[]
  readonly onUpdate?: () => void
}

export type GridValueChangeHandler<ID extends StableID = StableID> = NonNullable<GridOptions<ID>['onValueChange']>
export type GridHighlightedValueChangeHandler<ID extends StableID = StableID> = NonNullable<GridOptions<ID>['onHighlightedValueChange']>
export type GridEditModeChangeHandler<ID extends StableID = StableID> = NonNullable<GridOptions<ID>['onEditModeChange']>
export type GridEditStartHandler<ID extends StableID = StableID> = NonNullable<GridOptions<ID>['onEditStart']>
export type GridEditCommitHandler<ID extends StableID = StableID> = NonNullable<GridOptions<ID>['onEditCommit']>
export type GridEditCancelHandler<ID extends StableID = StableID> = NonNullable<GridOptions<ID>['onEditCancel']>
export type GridUpdateHandler<ID extends StableID = StableID> = NonNullable<GridOptions<ID>['onUpdate']>

export interface GridConnection<ID extends StableID = StableID>
  extends TerminalConfiguredConnection<GridEvent<ID>, GridState<ID>, GridConfiguration<ID>, GridControlledValues<ID>> {
  readonly grid: Grid<ID>
}

export function createGridControl<ID extends StableID>(options: GridOptions<ID>): FacadeConnection<GridConnection<ID>> {
  return unwrap(tryCreateGridControl(options))
}

export function tryCreateGridControl<ID extends StableID>(options: GridOptions<ID>): Result<FacadeConnection<GridConnection<ID>>> {
  return createFacadeConnection(options, (connected: GridOptions<ID>): Result<GridConnection<ID>> => {
    const grid = tryCreateGrid(connected.rows, connected)
    if (!grid.ok) return grid
    const readKey = (input: TerminalKeyboardInput, state: GridState<ID>): GridEvent<ID> | null => toGridEvent(input, state.editMode)
    const controller = createGridController<ID, TerminalKeyboardInput, GridCommand<ID>>({ ...connected, grid: grid.value }, {
      toEvent: readKey,
      toEffect: (command) => command,
      unsupported: unsupportedKey,
    })
    return controller.ok
      ? { ok: true, value: new TerminalGrid({ ...connected, controller: controller.value }, readKey) }
      : controller
  })
}

class TerminalGrid<ID extends StableID> extends TerminalConfiguredControl<
  GridEvent<ID>, GridState<ID>, GridCommand<ID>, GridConfiguration<ID>, GridControlledValues<ID>,
  GridController<ID, TerminalKeyboardInput, GridCommand<ID>>
> implements GridConnection<ID> {
  public get grid(): Grid<ID> { return this.controller.grid }
}

function toGridEvent({ key, altKey, ctrlKey }: TerminalKeyboardInput, editMode: GridEditMode): Extract<GridEvent, string> | null {
  if (altKey === true) return null
  if (editMode === 'editing') return ctrlKey === true ? null : key === 'enter' ? 'commit-edit' : key === 'escape' ? 'cancel-edit' : null
  if (key === 'home') return ctrlKey === true ? 'first' : 'row-start'
  if (key === 'end') return ctrlKey === true ? 'last' : 'row-end'
  if (ctrlKey === true) return null
  if (key === 'left' || key === 'right' || key === 'up' || key === 'down') return key
  if (key === 'space') return 'select'
  return key === 'enter' || key === 'edit' ? 'start-edit' : null
}
