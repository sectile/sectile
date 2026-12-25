import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import type { Result, StableID } from '@sectile/core'
import { tryCreateGrid, type Grid, type GridOptions as StructureGridOptions } from '@sectile/core/grid'
import {
  createGridController as createCoreGridController,
  type GridCommand,
  type GridConfiguration as CoreGridConfiguration,
  type GridControlledValues,
  type GridController as CoreGridController,
  type GridControllerOptions as CoreGridControllerOptions,
  type GridEditMode,
  type GridEvent,
  type GridState,
} from '@sectile/core/grid-control'
import { unwrap } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { createPageCells } from './composite/cell-edit.js'
import { DOMCompositeHost, type HostAttributes } from './composite/composite-host.js'
import { directionOf, readArrow, type PageConfiguration, type PageController } from './composite/reading-direction.js'
import { unsupportedKey, type KeyboardInput, type ReadingDirection } from './interaction/keyboard.js'

export type { GridControlledValues, GridEditLeave, GridEditMode, GridPolicies } from '@sectile/core/grid-control'

/** The cells of a grid, the rules for them and the reading direction, which the arrows follow. */
export interface GridConfiguration<ID extends StableID = StableID> extends CoreGridConfiguration<ID>, PageConfiguration {}

export interface GridControllerOptions<ID extends StableID = StableID> extends CoreGridControllerOptions<ID>, PageConfiguration {}

export interface GridController<ID extends StableID = StableID>
  extends Omit<CoreGridController<ID, KeyboardInput, GridCommand<ID>>, 'configure'>,
    PageController<GridConfiguration<ID>, GridControlledValues<ID>, RevisionSnapshot<GridState<ID>>> {}

export interface GridConnectionOptions<ID extends StableID = StableID> {
  readonly root: HTMLElement
  readonly controller: GridController<ID>
  readonly label?: string
  readonly onUpdate?: () => void
}

export interface GridOptions<ID extends StableID = StableID>
  extends StructureGridOptions, Omit<GridControllerOptions<ID>, 'grid'>, Omit<GridConnectionOptions<ID>, 'controller'> {
  readonly rows: readonly (readonly (ID | null)[])[]
}

export type GridValueChangeHandler<ID extends StableID = StableID> = NonNullable<GridOptions<ID>['onValueChange']>
export type GridHighlightedValueChangeHandler<ID extends StableID = StableID> = NonNullable<GridOptions<ID>['onHighlightedValueChange']>
export type GridEditModeChangeHandler<ID extends StableID = StableID> = NonNullable<GridOptions<ID>['onEditModeChange']>
export type GridEditStartHandler<ID extends StableID = StableID> = NonNullable<GridOptions<ID>['onEditStart']>
export type GridEditCommitHandler<ID extends StableID = StableID> = NonNullable<GridOptions<ID>['onEditCommit']>
export type GridEditCancelHandler<ID extends StableID = StableID> = NonNullable<GridOptions<ID>['onEditCancel']>
export type GridUpdateHandler<ID extends StableID = StableID> = NonNullable<GridOptions<ID>['onUpdate']>

export interface GridRootAttributesOptions {
  readonly rowCount: number
  readonly columnCount: number
  readonly label?: string
  readonly direction?: ReadingDirection
  readonly disabled?: boolean
  readonly readOnly?: boolean
  /** Whether the current cell exists and can receive focus; otherwise the root is the Tab entry. */
  readonly currentAvailable: boolean
}

export interface GridCellAttributesOptions {
  readonly row: number
  readonly column: number
  readonly selected: boolean
  readonly current: boolean
  /** Whether the cell cannot be used, by itself or because the whole grid is disabled. */
  readonly disabled?: boolean
}

/** Accessibility attributes the grid connection projects on its root, for server rendering and hydration. */
export function getGridRootAttributes(options: GridRootAttributesOptions): HostAttributes {
  return Object.freeze({
    role: 'grid', 'aria-rowcount': String(options.rowCount), 'aria-colcount': String(options.columnCount),
    'aria-label': options.label,
    'aria-disabled': options.disabled === true ? 'true' : undefined, 'aria-readonly': options.readOnly === true ? 'true' : undefined,
    dir: options.direction,
    tabindex: options.disabled !== true && !options.currentAvailable ? 0 : -1,
  })
}

/** Accessibility attributes the grid connection projects on one cell, for server rendering and hydration. */
export function getGridCellAttributes(options: GridCellAttributesOptions): HostAttributes {
  return Object.freeze({
    role: 'gridcell', 'aria-rowindex': String(options.row + 1), 'aria-colindex': String(options.column + 1),
    'aria-selected': String(options.selected),
    'aria-disabled': options.disabled === true ? 'true' : undefined,
    tabindex: options.current && options.disabled !== true ? 0 : -1,
  })
}

export interface GridConnection<ID extends StableID = StableID> {
  readonly grid: Grid<ID>
  getSnapshot(): RevisionSnapshot<GridState<ID>>
  syncControlledValues(values: GridControlledValues<ID>): Result<RevisionSnapshot<GridState<ID>>>
  /** Puts other cells and rules in the place of the old ones, together with the values that belong to them. */
  configure(configuration: GridConfiguration<ID>, values?: GridControlledValues<ID>): Result<RevisionSnapshot<GridState<ID>>>
  /** Names the grid, unless its author did. */
  setLabel(label: string | undefined): void
  /** Gives a cell its element. Its place is read from the grid. */
  setCellAttributes(element: HTMLElement, id: ID): void
  /** Lets go of a cell whose element leaves the page, unless it has another element by now. */
  releaseCell(element: HTMLElement, id: ID): void
  handleEvent(event: GridEvent<ID>): boolean
  /** Whether the grid used the key, so the browser must not act on it as well. */
  handleKeyboardEvent(event: KeyboardEvent): boolean
  focusCurrent(options?: FocusOptions): void
  disconnect(): void
}

export function createGridController<ID extends StableID>(options: GridControllerOptions<ID>): Result<GridController<ID>> {
  return createPageCells<
    ID, CoreGridConfiguration<ID>, GridControllerOptions<ID>, GridControlledValues<ID>, RevisionSnapshot<GridState<ID>>,
    CoreGridController<ID, KeyboardInput, GridCommand<ID>>
  >(options, (checked, direction) => createCoreGridController(checked, {
    toEvent: (input, state) => toGridEvent(input, state.editMode, direction.current),
    toEffect: (command) => command,
    unsupported: unsupportedKey,
  }))
}

/** Connects a grid to its elements. */
export function connectGrid<ID extends StableID>(options: GridConnectionOptions<ID>): GridConnection<ID> {
  return new DOMGrid(options)
}

export function createGridControl<ID extends StableID>(options: GridOptions<ID>): FacadeConnection<GridConnection<ID>> {
  return unwrap(tryCreateGridControl(options))
}

export function tryCreateGridControl<ID extends StableID>(options: GridOptions<ID>): Result<FacadeConnection<GridConnection<ID>>> {
  return createFacadeConnection(options, (connected: GridOptions<ID>): Result<GridConnection<ID>> => {
    const grid = tryCreateGrid(connected.rows, connected)
    if (!grid.ok) return grid
    const controller = createGridController({ ...connected, grid: grid.value })
    return controller.ok ? { ok: true, value: connectGrid({ ...connected, controller: controller.value }) } : controller
  })
}

class DOMGrid<ID extends StableID> implements GridConnection<ID> {
  readonly #controller: GridController<ID>
  readonly #host: DOMCompositeHost<ID, GridState<ID>, GridEvent<ID>, GridCommand<ID>, GridConfiguration<ID>, GridControlledValues<ID>>

  public constructor({ controller, root, label, onUpdate }: GridConnectionOptions<ID>) {
    this.#controller = controller
    this.#host = new DOMCompositeHost({
      root,
      controller,
      rootAttributes: () => getGridRootAttributes({
        rowCount: controller.grid.rowCount, columnCount: controller.grid.columnCount, currentAvailable: false,
        ...controller.getInteraction(), ...directionOf(controller),
      }),
      itemAttributes: (id, state) => {
        const position = controller.grid.positionOf(id)
        return position === null ? null : getGridCellAttributes({
          ...position, selected: state.selection.has(id), current: false, disabled: !controller.available(id),
        })
      },
      changed: (previous, state) => previous.selection === state.selection
        ? []
        : [...previous.selection.selected, ...state.selection.selected],
      toEvent: (input, state) => toGridEvent(input, state.editMode, controller.direction),
      press: (id) => ({ type: 'select', id }),
      enter: (id) => ({ type: 'focus', id }),
      start: 'down',
      leave: 'leave',
      onUpdate,
    })
    if (label !== undefined) this.#host.setLabel(label)
  }

  public get grid(): Grid<ID> { return this.#controller.grid }
  public getSnapshot(): RevisionSnapshot<GridState<ID>> { return this.#host.getSnapshot() }
  public syncControlledValues(values: GridControlledValues<ID>): Result<RevisionSnapshot<GridState<ID>>> {
    return this.#host.syncControlledValues(values)
  }
  public configure(configuration: GridConfiguration<ID>, values?: GridControlledValues<ID>): Result<RevisionSnapshot<GridState<ID>>> {
    return this.#host.configure(configuration, values)
  }
  public setLabel(label: string | undefined): void { this.#host.setLabel(label) }
  public setCellAttributes(element: HTMLElement, id: ID): void { this.#host.setItem(element, id) }
  public releaseCell(element: HTMLElement, id: ID): void { this.#host.releaseItem(id, element) }
  public handleEvent(event: GridEvent<ID>): boolean { return this.#host.handleEvent(event) }
  public handleKeyboardEvent(event: KeyboardEvent): boolean { return this.#host.handleKeyboardEvent(event) }
  public focusCurrent(options?: FocusOptions): void { this.#host.focusCurrent(options) }
  public disconnect(): void { this.#host.disconnect() }
}

function toGridEvent(input: KeyboardInput, editMode: GridEditMode, direction: ReadingDirection | undefined):Extract<GridEvent, string> | null {
  const { key } = input
  const jump = input.ctrlKey === true || input.metaKey === true
  if (input.altKey === true) return null
  if (editMode === 'editing') {
    if (jump) return null
    return key === 'Enter' ? 'commit-edit' : key === 'Escape' ? 'cancel-edit' : null
  }
  if (key === 'Home') return jump ? 'first' : 'row-start'
  if (key === 'End') return jump ? 'last' : 'row-end'
  if (jump) return null
  if (key === 'ArrowUp') return 'up'
  if (key === 'ArrowDown') return 'down'
  if (key === ' ') return 'select'
  if (key === 'Enter' || key === 'F2') return 'start-edit'
  return readArrow(key, direction)
}
