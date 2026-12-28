import { type ChartViewState, tryCreateChartViewState } from '../../contract.js'
import type { ChartResult } from '../../result.js'
import type { ChartModelState } from '../model/model.contracts.js'
import { chartFail, chartOK } from '../chart.result.js'
import {
  chartAxisView,
  type ChartViewAction,
  type ChartViewPhase,
  reduceChartViewAction,
  reduceChartViewActions,
} from './interaction.view.js'
import { sameChartView, sameViewIDs, windowEnd, windowStart } from './view-contract.js'
import type { StableID } from '@sectile/core'
import { asTransitionRejection, unwrap } from '@sectile/core/result'

export type ChartSelection<ID extends StableID = StableID> =
  | { readonly type: 'points'; readonly ids: readonly ID[] }
  | { readonly type: 'axis-interval'; readonly axisID: ID; readonly start: number; readonly end: number }
  | {
    readonly type: 'domain-region'
    readonly xAxisID: ID
    readonly xStart: number
    readonly xEnd: number
    readonly yAxisID: ID
    readonly yStart: number
    readonly yEnd: number
  }

export interface ChartState<ID extends StableID = StableID> {
  readonly generation: number
  readonly activeDatum: ID | null
  readonly cursor: ID | null
  readonly selection: ChartSelection<ID>
  readonly view: ChartViewState<ID> | null
}

export interface ChartControlledValues<ID extends StableID = StableID> {
  readonly activeDatum?: ID | null
  readonly cursor?: ID | null
  readonly selection?: ChartSelection<ID>
  readonly view?: ChartViewState<ID> | null
}

export type ChartEvent<ID extends StableID = StableID> = ChartViewAction<ID>
  | { readonly type: 'apply-axis-view-actions'; readonly actions: readonly ChartViewAction<ID>[] }
  | { readonly type: 'pointer-candidate'; readonly id: ID | null }
  | { readonly type: 'set-active'; readonly id: ID | null }
  | { readonly type: 'set-cursor'; readonly id: ID | null }
  | { readonly type: 'set-selection'; readonly selection: ChartSelection<ID> }
  | { readonly type: 'move-focus'; readonly direction: 'next' | 'previous' | 'first' | 'last' }

export type ChartCommand<ID extends StableID = StableID> =
  | { readonly type: 'focus-datum'; readonly id: ID }
  | { readonly type: 'announce-datum'; readonly id: ID }
  | { readonly type: 'active-change-requested'; readonly id: ID | null }
  | { readonly type: 'cursor-change-requested'; readonly id: ID | null }
  | { readonly type: 'selection-change-requested'; readonly selection: ChartSelection<ID> }
  | { readonly type: 'view-change-requested'; readonly view: ChartViewState<ID>; readonly phase: ChartViewPhase
      readonly phases?: readonly { readonly axisID: ID; readonly phase: ChartViewPhase }[] }
  | { readonly type: 'view-phase'; readonly axisID: ID; readonly phase: ChartViewPhase; readonly changed: boolean }
  | { readonly type: 'render-requested'; readonly generation: number }

export interface ChartControlFlags {
  readonly activeDatum?: boolean
  readonly cursor?: boolean
  readonly selection?: boolean
  readonly view?: boolean
}

export interface ChartTransition<ID extends StableID = StableID> {
  readonly state: ChartState<ID>
  readonly commands: readonly ChartCommand<ID>[]
  readonly changed: boolean
}

const EMPTY_COMMANDS: readonly never[] = Object.freeze([])
const EMPTY_SELECTION: ChartSelection<never> = Object.freeze({ type: 'points', ids: Object.freeze([]) })

const pointSelectionIndexes = new WeakMap<object, ReadonlySet<StableID>>()

export function chartSelectionContains<ID extends StableID>(selection: ChartSelection<ID>, id: ID): boolean {
  if (selection.type !== 'points') return false
  let index = pointSelectionIndexes.get(selection)
  if (index === undefined) {
    index = new Set(selection.ids)
    pointSelectionIndexes.set(selection, index)
  }
  return index.has(id)
}

export function createChartState<ID extends StableID>(
  model: ChartModelState<ID>,
  controlled: ChartControlledValues<ID> = {},
): ChartState<ID> {
  return unwrap(tryCreateChartState(model, controlled))
}

export function tryCreateChartState<ID extends StableID>(
  model: ChartModelState<ID>,
  controlled: ChartControlledValues<ID> = {},
): ChartResult<ChartState<ID>> {
  if (controlled === null || typeof controlled !== 'object') return invalidInteraction('Controlled chart values must be an object.')
  const active = validateOptionalDatum(model, controlled.activeDatum ?? null)
  if (!active.ok) return active
  const cursor = validateOptionalDatum(model, controlled.cursor ?? null)
  if (!cursor.ok) return cursor
  const view = normalizeView(controlled.view ?? null)
  if (!view.ok) return view
  const selection = normalizeSelection(model, controlled.selection ?? { type: 'points', ids: [] }, view.value)
  if (!selection.ok) return selection
  return chartOK(freezeState(model.generation, active.value, cursor.value, selection.value, view.value))
}

export function reconcileChartState<ID extends StableID>(
  state: ChartState<ID>,
  model: ChartModelState<ID>,
  controlled: ChartControlledValues<ID> = {},
): ChartResult<ChartState<ID>> {
  if (controlled === null || typeof controlled !== 'object') return invalidInteraction('Controlled chart values must be an object.')
  const active = controlled.activeDatum !== undefined
    ? validateOptionalDatum(model, controlled.activeDatum)
    : chartOK(state.activeDatum !== null && model.indexOf(state.activeDatum) >= 0 ? state.activeDatum : null)
  if (!active.ok) return active
  const cursor = controlled.cursor !== undefined
    ? validateOptionalDatum(model, controlled.cursor)
    : chartOK(state.cursor !== null && model.indexOf(state.cursor) >= 0 ? state.cursor : null)
  if (!cursor.ok) return cursor
  const view = controlled.view === undefined ? chartOK(state.view) : normalizeView(controlled.view)
  if (!view.ok) return view
  const selection = controlled.selection === undefined
    ? chartOK(carrySelection(model, state.selection, state.view, view.value))
    : normalizeSelection(model, controlled.selection, view.value)
  if (!selection.ok) return selection
  const next = freezeState(model.generation, active.value, cursor.value, selection.value, view.value)
  return chartOK(sameState(state, next) ? state : next)
}

/**
 * Carries the state into another model together with the values an owner gives for it. What the owner names and the
 * model does not have is let go rather than refused, so a value of the owner never holds back the data.
 */
export function carryChartState<ID extends StableID>(
  state: ChartState<ID>,
  model: ChartModelState<ID>,
  values: ChartControlledValues<ID>,
): ChartResult<ChartState<ID>> {
  const held = values.selection === undefined ? chartOK(state.selection) : captureSelection(values.selection)
  if (!held.ok) return held
  const { activeDatum = state.activeDatum, cursor = state.cursor, view = state.view } = values
  // A selection the owner chose anew already names the places of the new data.
  const before = sameSelection(state.selection, held.value) ? state.view : null
  return reconcileChartState(freezeState(state.generation, activeDatum, cursor, held.value, before), model, { view })
}

export function reduceChartEvent<ID extends StableID>(
  model: ChartModelState<ID>,
  state: ChartState<ID>,
  event: ChartEvent<ID>,
  controlled: ChartControlFlags = {},
): ChartResult<ChartTransition<ID>> {
  return reduceEvent(reduceChartViewEvent, { model, state, event, controlled })
}

type ChartViewEvent<ID extends StableID> = Extract<ChartEvent<ID>, { readonly type: 'apply-axis-view-actions' | ChartViewAction['type'] }>

/** Reduces an event of a chart whose axes move only where `reduceView` is there to move them. */
export function reduceEvent<ID extends StableID>(
  reduceView: typeof reduceChartViewEvent | undefined,
  source: {
    readonly model: ChartModelState<ID>
    readonly state: ChartState<ID>
    readonly event: ChartEvent<ID>
    readonly controlled: ChartControlFlags
  },
): ChartResult<ChartTransition<ID>> {
  return asTransitionRejection(reduceChecked(reduceView, source))
}

function reduceChecked<ID extends StableID>(
  reduceView: typeof reduceChartViewEvent | undefined, { model, state, event, controlled }: Parameters<typeof reduceEvent<ID>>[1],
): ChartResult<ChartTransition<ID>> {
  if (state.generation !== model.generation) return invalidInteraction('Chart state generation must match its model generation.')
  if (event === null || typeof event !== 'object' || typeof event.type !== 'string') return invalidInteraction('Chart event is invalid.')
  if (event.type === 'pointer-candidate' || event.type === 'set-active') {
    const candidate = validateOptionalDatum(model, event.id)
    return candidate.ok ? updateActive(state, candidate.value, controlled.activeDatum === true) : candidate
  }
  if (event.type === 'set-cursor') {
    const candidate = validateOptionalDatum(model, event.id)
    return candidate.ok ? updateCursor(state, candidate.value, controlled.cursor === true) : candidate
  }
  if (event.type === 'set-selection') {
    const selection = normalizeSelection(model, event.selection, state.view)
    return selection.ok ? updateSelection(state, selection.value, controlled.selection === true) : selection
  }
  if (event.type === 'move-focus') {
    if (event.direction !== 'next' && event.direction !== 'previous'
      && event.direction !== 'first' && event.direction !== 'last') return invalidInteraction('Chart focus direction is invalid.')
    return updateCursor(state, movedCursor(model, state.cursor, event.direction), controlled.cursor === true)
  }
  if (event.type === 'apply-axis-view-actions' || event.type === 'set-axis-view' || event.type === 'pan-axis-view'
    || event.type === 'zoom-axis-view' || event.type === 'reset-axis-view') {
    if (reduceView === undefined) return invalidInteraction('Chart axis view action requires chartViewFeature.')
    return reduceView(state, event, controlled.view === true)
  }
  return invalidInteraction('Chart event type is invalid.')
}

export function reduceChartViewEvent<ID extends StableID>(
  state: ChartState<ID>, event: ChartViewEvent<ID>, controlled: boolean,
): ChartResult<ChartTransition<ID>> {
  if (state.view === null) return invalidInteraction('Chart axis view action requires enabled axis view state.')
  const batch = event.type === 'apply-axis-view-actions'
  const reduced = batch ? reduceChartViewActions(state.view, event.actions) : reduceChartViewAction(state.view, event)
  if (!reduced.ok) return reduced
  const view = reduced.value.state
  const phases = 'phases' in reduced.value ? reduced.value.phases : [Object.freeze({
    type: 'view-phase' as const, axisID: reduced.value.axis.axisID, phase: reduced.value.phase, changed: reduced.value.changed,
  })]
  if (state.view === view) return transition(state, phases, false)
  if (controlled) {
    const changed = phases.filter((phase) => phase.changed)
    const phase = changed[0]?.phase ?? 'settled'
    return transition(state, [Object.freeze({ type: 'view-change-requested', view, phase,
      ...(batch ? { phases: Object.freeze(changed) } : {}),
    })], false)
  }
  return changedState(state, { view }, phases)
}

function updateActive<ID extends StableID>(state: ChartState<ID>, id: ID | null, controlled: boolean): ChartResult<ChartTransition<ID>> {
  if (state.activeDatum === id) return unchanged(state)
  if (controlled) return transition<ID>(state, [Object.freeze({ type: 'active-change-requested', id })], false)
  return changedState(state, { activeDatum: id })
}

function updateCursor<ID extends StableID>(state: ChartState<ID>, id: ID | null, controlled: boolean): ChartResult<ChartTransition<ID>> {
  if (state.cursor === id) return unchanged(state)
  if (controlled) return transition<ID>(state, [Object.freeze({ type: 'cursor-change-requested', id })], false)
  const commands: ChartCommand<ID>[] = []
  if (id !== null) {
    commands.push(Object.freeze({ type: 'focus-datum', id }))
    commands.push(Object.freeze({ type: 'announce-datum', id }))
  }
  return changedState(state, { cursor: id }, commands)
}

function updateSelection<ID extends StableID>(state: ChartState<ID>, selection: ChartSelection<ID>, controlled: boolean): ChartResult<ChartTransition<ID>> {
  if (sameSelection(state.selection, selection)) return unchanged(state)
  if (controlled) return transition<ID>(state, [Object.freeze({ type: 'selection-change-requested', selection })], false)
  return changedState(state, { selection })
}

function changedState<ID extends StableID>(
  state: ChartState<ID>,
  patch: Partial<Pick<ChartState<ID>, 'activeDatum' | 'cursor' | 'selection' | 'view'>>,
  commands: readonly ChartCommand<ID>[] = EMPTY_COMMANDS,
): ChartResult<ChartTransition<ID>> {
  const next = freezeState(
    state.generation,
    'activeDatum' in patch ? (patch.activeDatum as ID | null) : state.activeDatum,
    'cursor' in patch ? (patch.cursor as ID | null) : state.cursor,
    patch.selection ?? state.selection,
    'view' in patch ? (patch.view as ChartViewState<ID> | null) : state.view,
  )
  return transition(next, [...commands, Object.freeze({ type: 'render-requested', generation: state.generation })], true)
}

function transition<ID extends StableID>(state: ChartState<ID>, commands: readonly ChartCommand<ID>[], changed: boolean): ChartResult<ChartTransition<ID>> {
  return chartOK(Object.freeze({ state, commands: Object.freeze(commands), changed }))
}

function unchanged<ID extends StableID>(state: ChartState<ID>): ChartResult<ChartTransition<ID>> {
  return chartOK(Object.freeze({ state, commands: EMPTY_COMMANDS, changed: false }))
}

function movedCursor<ID extends StableID>(
  model: ChartModelState<ID>, current: ID | null, direction: 'next' | 'previous' | 'first' | 'last',
): ID | null {
  if (model.size === 0) return null
  if (direction === 'first') return model.identityAt(0)
  if (direction === 'last') return model.identityAt(model.size - 1)
  if (current === null) return direction === 'next' ? model.identityAt(0) : model.identityAt(model.size - 1)
  const index = model.indexOf(current)
  if (index < 0) return direction === 'next' ? model.identityAt(0) : model.identityAt(model.size - 1)
  return direction === 'next'
    ? model.identityAt(Math.min(model.size - 1, index + 1))
    : model.identityAt(Math.max(0, index - 1))
}

function normalizeSelection<ID extends StableID>(
  model: ChartModelState<ID>, input: ChartSelection<ID>, view: ChartViewState<ID> | null,
): ChartResult<ChartSelection<ID>> {
  const captured = captureSelection(input)
  if (!captured.ok) return captured
  const selection = captured.value
  if (selection.type === 'axis-interval') {
    if (!validSelectionBounds(view, selection.axisID, selection.start, selection.end)) {
      return invalidInteraction('Chart axis selection must reference an enabled axis and stay inside its data.')
    }
  } else if (selection.type === 'domain-region') {
    if (!validSelectionBounds(view, selection.xAxisID, selection.xStart, selection.xEnd, 'x')
      || !validSelectionBounds(view, selection.yAxisID, selection.yStart, selection.yEnd, 'y')) {
      return invalidInteraction('Chart domain region must reference enabled axes and stay inside their data.')
    }
  } else for (const id of selection.ids) if (model.indexOf(id) < 0) return missingDatum(id)
  return captured
}

/** Reads a selection by its own shape; whether the chart has what it names is for the caller. */
function captureSelection<ID extends StableID>(selection: ChartSelection<ID>): ChartResult<ChartSelection<ID>> {
  if (selection === null || typeof selection !== 'object') return invalidInteraction('Chart selection is invalid.')
  const type = selection.type
  if (type === 'axis-interval') {
    const { axisID, start, end } = selection
    return orderedBounds(start, end) ? chartOK(Object.freeze({ type, axisID, start, end }))
      : invalidInteraction('Chart axis selection must contain finite ordered bounds.')
  }
  if (type === 'domain-region') {
    const { xAxisID, xStart, xEnd, yAxisID, yStart, yEnd } = selection
    return orderedBounds(xStart, xEnd) && orderedBounds(yStart, yEnd)
      ? chartOK(Object.freeze({ type, xAxisID, xStart, xEnd, yAxisID, yStart, yEnd }))
      : invalidInteraction('Chart domain region must contain finite ordered bounds.')
  }
  if (type !== 'points') return invalidInteraction('Chart point selection must contain an identity array.')
  const ids = selection.ids
  if (!Array.isArray(ids)) return invalidInteraction('Chart point selection must contain an identity array.')
  return new Set(ids).size === ids.length ? chartOK(Object.freeze({ type, ids: Object.freeze([...ids]) }))
    : invalidInteraction('Chart point selection identities must be unique.')
}

function orderedBounds(start: unknown, end: unknown): boolean { return finite(start) && finite(end) && start <= end }

function validSelectionBounds<ID extends StableID>(
  view: ChartViewState<ID> | null, axisID: ID, start: number, end: number, orientation?: 'x' | 'y',
): boolean {
  const axis = view === null ? null : chartAxisView(view, axisID)
  if (axis === null || (orientation !== undefined && axis.orientation !== undefined && axis.orientation !== orientation)) return false
  return start >= windowStart(axis.base) && end <= windowEnd(axis.base)
    && (axis.scale !== 'categorical' || (Number.isSafeInteger(start) && Number.isSafeInteger(end)))
}

/** What is left of a selection in new data: the points that are still there, or the part of the range the axes still have. */
function carrySelection<ID extends StableID>(
  model: ChartModelState<ID>, selection: ChartSelection<ID>, previous: ChartViewState<ID> | null, view: ChartViewState<ID> | null,
): ChartSelection<ID> {
  let carried: ChartSelection<ID>
  if (selection.type === 'points') {
    const ids = selection.ids.filter((id) => model.indexOf(id) >= 0)
    if (ids.length === selection.ids.length) return selection
    carried = { type: 'points', ids: Object.freeze(ids) }
  } else if (selection.type === 'axis-interval') {
    const range = carryRange(selection.axisID, [selection.start, selection.end], previous, view)
    if (range === null) return EMPTY_SELECTION
    carried = { type: 'axis-interval', axisID: selection.axisID, start: range[0], end: range[1] }
  } else {
    const x = carryRange(selection.xAxisID, [selection.xStart, selection.xEnd], previous, view)
    const y = carryRange(selection.yAxisID, [selection.yStart, selection.yEnd], previous, view)
    if (x === null || y === null) return EMPTY_SELECTION
    carried = { type: 'domain-region', xAxisID: selection.xAxisID, xStart: x[0], xEnd: x[1],
      yAxisID: selection.yAxisID, yStart: y[0], yEnd: y[1] }
  }
  return sameSelection(selection, carried) ? selection : Object.freeze(carried)
}

/** The part of a selected range its axis still has, following categories to their new slots, or null when nothing is left. */
function carryRange<ID extends StableID>(
  axisID: ID, [start, end]: readonly [number, number], previous: ChartViewState<ID> | null, view: ChartViewState<ID> | null,
): readonly [number, number] | null {
  const before = previous === null ? null : chartAxisView(previous, axisID)
  const axis = view === null ? null : chartAxisView(view, axisID)
  if (axis === null || (before !== null && (before.scale !== axis.scale || before.orientation !== axis.orientation))) return null
  if (before?.categories !== undefined && axis.categories !== undefined && !sameViewIDs(before.categories, axis.categories)) {
    const slots = new Map(axis.categories.map((category, slot) => [category, slot]))
    const kept = before.categories.slice(start - windowStart(before.base), end - windowStart(before.base))
      .map((category) => slots.get(category)).filter((slot) => slot !== undefined)
    if (kept.length === 0) return null
    const first = kept.reduce((least, slot) => Math.min(least, slot))
    return [windowStart(axis.base) + first, windowStart(axis.base) + kept.reduce((most, slot) => Math.max(most, slot)) + 1]
  }
  const low = Math.max(start, windowStart(axis.base))
  const high = Math.min(end, windowEnd(axis.base))
  return low < high || (low === high && start === end) ? [low, high] : null
}

function validateOptionalDatum<ID extends StableID>(model: ChartModelState<ID>, id: ID | null): ChartResult<ID | null> {
  return id === null || model.indexOf(id) >= 0 ? chartOK(id) : missingDatum(id)
}

function missingDatum<T>(id: StableID): ChartResult<T> {
  return chartFail('transition-rejection', 'chart-datum-missing', 'Chart datum identity does not exist.', { id })
}

function freezeState<ID extends StableID>(
  generation: number, activeDatum: ID | null, cursor: ID | null,
  selection: ChartSelection<ID>, view: ChartViewState<ID> | null,
): ChartState<ID> {
  return Object.freeze({ generation, activeDatum, cursor, selection, view })
}

function sameState<ID extends StableID>(left: ChartState<ID>, right: ChartState<ID>): boolean {
  return left.generation === right.generation && left.activeDatum === right.activeDatum && left.cursor === right.cursor
    && sameSelection(left.selection, right.selection) && sameChartView(left.view, right.view)
}

function normalizeView<ID extends StableID>(view: ChartViewState<ID> | null): ChartResult<ChartViewState<ID> | null> {
  return view === null ? chartOK(null) : tryCreateChartViewState(view.axes, view.revision)
}

export function sameSelection<ID extends StableID>(left: ChartSelection<ID>, right: ChartSelection<ID> | undefined): boolean {
  if (left === right) return true
  if (right === undefined || left.type !== right.type) return false
  if (left.type === 'axis-interval' && right.type === 'axis-interval') {
    return left.axisID === right.axisID && left.start === right.start && left.end === right.end
  }
  if (left.type === 'domain-region' && right.type === 'domain-region') {
    return left.xAxisID === right.xAxisID && left.xStart === right.xStart && left.xEnd === right.xEnd
      && left.yAxisID === right.yAxisID && left.yStart === right.yStart && left.yEnd === right.yEnd
  }
  return left.type === 'points' && right.type === 'points' && sameViewIDs(left.ids, right.ids)
}

function invalidInteraction<T>(message: string): ChartResult<T> {
  return chartFail('construction', 'chart-interaction-invalid', message)
}

function finite(value: unknown): value is number { return typeof value === 'number' && Number.isFinite(value) }
