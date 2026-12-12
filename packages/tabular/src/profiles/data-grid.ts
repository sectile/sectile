import { unwrap } from '@sectile/core/result'
import {
  createGridProfileController,
  type GridCellRange,
  type GridCellRangeProjection,
  type GridCursorInput,
  type GridCursorState,
  type GridCursorTarget,
  type GridDetailCursor,
  type GridEditConflict,
  type GridEditEntry,
  type GridEditInput,
  type GridEditSettlement,
  type GridEditState,
  type GridProfileCommand,
  type GridProfileControlledValues,
  type GridProfileController,
  type GridProfileEvent,
  type GridProfileOptions,
  type GridProfileProjection,
  type GridProfileState,
  type GridProfileUpdate,
  type GridSpanSemantics,
} from './grid.js'
import type { TabularResult } from '../tabular.contracts.js'

export type DataGridCellRange = GridCellRange
export type DataGridCellRangeProjection = GridCellRangeProjection
export type DataGridCursorState = GridCursorState
export type DataGridCursorInput = GridCursorInput
export type DataGridCursorTarget = GridCursorTarget
export type DataGridDetailCursor = GridDetailCursor
export type DataGridSpanSemantics = GridSpanSemantics
export type DataGridEditState = GridEditState
export type DataGridEditInput = GridEditInput
export type DataGridEditEntry = GridEditEntry
export type DataGridEditConflict = GridEditConflict
export type DataGridEditSettlement = GridEditSettlement
export type DataGridState = GridProfileState
export type DataGridProjection = GridProfileProjection
export type DataGridEvent = GridProfileEvent
export type DataGridCommand = GridProfileCommand
export type DataGridControlledValues = GridProfileControlledValues
export type DataGridUpdate = GridProfileUpdate
export interface DataGridOptions extends GridProfileOptions {}
export interface DataGridController extends GridProfileController {}

export function createDataGrid(options: DataGridOptions): DataGridController {
  return unwrap(tryCreateDataGrid(options))
}

export function tryCreateDataGrid(options: DataGridOptions): TabularResult<DataGridController> {
  return createGridProfileController('data-grid', options)
}

export function applyDataGridEvent(
  controller: DataGridController,
  event: DataGridEvent,
  expectedRevision?: number,
): TabularResult<DataGridUpdate> {
  return controller.dispatch(event, expectedRevision)
}

export type {
  TabularCellAddress,
  TabularControlledValues,
  TabularViewResponse,
  TabularWireValue,
} from '../tabular.contracts.js'
