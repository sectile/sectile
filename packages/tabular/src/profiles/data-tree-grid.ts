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
  type GridExpansionState,
  type GridProfileCommand,
  type GridProfileControlledValues,
  type GridProfileController,
  type GridProfileEvent,
  type GridProfileOptions,
  type GridProfileProjection,
  type GridProfileRow,
  type GridProfileState,
  type GridProfileUpdate,
  type GridSpanSemantics,
} from './grid.js'
import type { TabularResult } from '../tabular.contracts.js'

export type DataTreeGridCellRange = GridCellRange
export type DataTreeGridCellRangeProjection = GridCellRangeProjection
export type DataTreeGridCursorState = GridCursorState
export type DataTreeGridCursorInput = GridCursorInput
export type DataTreeGridCursorTarget = GridCursorTarget
export type DataTreeGridDetailCursor = GridDetailCursor
export type DataTreeGridSpanSemantics = GridSpanSemantics
export type DataTreeGridEditState = GridEditState
export type DataTreeGridEditInput = GridEditInput
export type DataTreeGridEditEntry = GridEditEntry
export type DataTreeGridEditConflict = GridEditConflict
export type DataTreeGridEditSettlement = GridEditSettlement
export type DataTreeGridExpansionState = GridExpansionState
export type DataTreeGridRow = GridProfileRow
export type DataTreeGridState = GridProfileState
export type DataTreeGridProjection = GridProfileProjection
export type DataTreeGridEvent = GridProfileEvent
export type DataTreeGridCommand = GridProfileCommand
export type DataTreeGridControlledValues = GridProfileControlledValues
export type DataTreeGridUpdate = GridProfileUpdate
export interface DataTreeGridOptions extends GridProfileOptions {}
export interface DataTreeGridController extends GridProfileController {}

export function createDataTreeGrid(options: DataTreeGridOptions): DataTreeGridController {
  return unwrap(tryCreateDataTreeGrid(options))
}

export function tryCreateDataTreeGrid(options: DataTreeGridOptions): TabularResult<DataTreeGridController> {
  return createGridProfileController('data-tree-grid', options)
}

export function applyDataTreeGridEvent(
  controller: DataTreeGridController,
  event: DataTreeGridEvent,
  expectedRevision?: number,
): TabularResult<DataTreeGridUpdate> {
  return controller.dispatch(event, expectedRevision)
}

export type {
  TabularCellAddress,
  TabularControlledValues,
  TabularViewResponse,
  TabularWireValue,
} from '../tabular.contracts.js'
