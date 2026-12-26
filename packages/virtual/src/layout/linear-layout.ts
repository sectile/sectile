import type { LinearAxis, LinearFlow } from './track.js'
export type { LinearAxis, LinearFlow } from './track.js'
import type { StableID } from '@sectile/core'
import type { VirtualResult } from '../error.js'
import { canRequestCollectionWindow, type CollectionWindowEvent, type CollectionWindowState } from '@sectile/core/collection-window'
import { tryApplySequencePatch, tryCreateSequence, type Sequence, type SequencePatch } from '@sectile/core/sequence'
import { asTransitionRejection, unwrap } from '@sectile/core/result'
import { invalidateExactExtents, tryCreateExtentIndex, type Extent, type ExtentIndex, type ExtentUpdate } from '../indexes/extent-index.js'
import { fail, isRecord, isSequencePatch, measurementBatchFailure, noOp, ok } from '../foundation.js'
import { extentValue, isFiniteTrackContentExtent, trackContentExtent, trackRange, trackSpan } from './track.js'
import {
  alignedScrollOffset, anchorForPlan, normalizeQuery, pointDelta, placedIn, scrollTargetViewport, ZERO_POINT,
  type VirtualAnchor, type VirtualLayoutMutation, type VirtualLayoutPlan, type VirtualLayoutStrategy,
  type VirtualMeasurementBatch, type VirtualPlacement, type VirtualPoint, type VirtualQueryInput,
  type VirtualRect, type VirtualScrollAlignment,
} from './layout.js'

const linearLayoutStateBrand: unique symbol = Symbol('SectileLinearLayoutState')

export interface LinearLayoutState<ID extends StableID = StableID> {
  readonly [linearLayoutStateBrand]: true
  readonly domain: Sequence<ID>
  readonly extents: ExtentIndex
  readonly axis: LinearAxis
  readonly flow: LinearFlow
  readonly gap: number
  readonly crossOffset: number
  readonly crossExtent: number
  readonly generation: number
}
export interface LinearLayoutSnapshot<ID extends StableID = StableID> {
  readonly schemaVersion: 1
  readonly kind: 'linear'
  readonly ids: readonly ID[]
  readonly sequenceMaxItems: number
  readonly sequenceMaxIDCodeUnits: number
  readonly extents: readonly Extent[]
  readonly extentMaxItems: number
  readonly axis: LinearAxis
  readonly flow: LinearFlow
  readonly gap: number
  readonly crossOffset: number
  readonly crossExtent: number
  readonly generation: number
}
export interface LinearLayoutInput { readonly axis?: LinearAxis; readonly flow?: LinearFlow; readonly gap?: number; readonly crossOffset?: number; readonly crossExtent?: number }
export interface LinearMeasurement { readonly index: number; readonly extent: Extent }
export interface LinearPatch<ID extends StableID = StableID> { readonly patch: SequencePatch<ID>; readonly insertedExtents?: readonly Extent[] }
export interface LinearLayoutWindow {
  readonly generation: number
  readonly contentSize: { readonly width: number; readonly height: number }
  readonly viewport: VirtualRect
  readonly renderBounds: VirtualRect
  readonly renderStart: number
  readonly renderEnd: number
  readonly visibleStart: number
  readonly visibleEnd: number
}

interface LinearWindowBase {
  start: number
  end: number
  bounds: VirtualRect
  maxExtra?: number
}

export const linearLayoutStrategy: VirtualLayoutStrategy<LinearLayoutState, StableID, LinearMeasurement, LinearPatch> = Object.freeze({
  kind: 'linear',
  supportsPrefetch: true,
  tryQuery: (state: LinearLayoutState, input: VirtualQueryInput) => tryQueryLinearLayout(state, input),
  tryAnchor: (state: LinearLayoutState, viewport: VirtualRect) => tryLinearAnchor(state, viewport),
  tryMeasure: (state: LinearLayoutState, batch: VirtualMeasurementBatch<LinearMeasurement>) => tryApplyLinearMeasurements(state, batch),
  tryMutate: (state: LinearLayoutState, input: { readonly mutation: LinearPatch; readonly anchor?: VirtualAnchor | null }) => tryApplyLinearPatch(state, input.mutation, input.anchor),
  tryScrollTarget: (state: LinearLayoutState, id: StableID, viewport: VirtualRect, alignment?: VirtualScrollAlignment) => tryLinearScrollTarget(state, id, viewport, alignment),
})

export function linearLayoutStrategyFor<ID extends StableID>(): VirtualLayoutStrategy<LinearLayoutState<ID>, ID, LinearMeasurement, LinearPatch<ID>> {
  return linearLayoutStrategy as VirtualLayoutStrategy<LinearLayoutState<ID>, ID, LinearMeasurement, LinearPatch<ID>>
}

export function createLinearLayout<ID extends StableID>(domain: Sequence<ID>, extents: ExtentIndex, input: LinearLayoutInput = {}): LinearLayoutState<ID> {
  return unwrap(tryCreateLinearLayout(domain, extents, input))
}

export function tryCreateLinearLayout<ID extends StableID>(domain: Sequence<ID>, extents: ExtentIndex, input: LinearLayoutInput = {}): VirtualResult<LinearLayoutState<ID>> {
  if (domain.size !== extents.size) return fail('construction', 'virtual-layout-domain-mismatch', 'Linear domain and extent index must have the same size.', { domainSize: domain.size, extentSize: extents.size })
  const axis = input.axis ?? 'vertical'
  const flow = input.flow ?? 'forward'
  const gap = input.gap ?? 0
  const crossOffset = input.crossOffset ?? 0
  const crossExtent = input.crossExtent ?? 0
  if ((axis !== 'vertical' && axis !== 'horizontal') || (flow !== 'forward' && flow !== 'reverse')
    || !finiteNonNegative(gap) || !finiteNonNegative(crossOffset) || !finiteNonNegative(crossExtent)) {
    return geometryFailure('Linear axis, flow, gap, and cross geometry are invalid.')
  }
  if (!isFiniteTrackContentExtent(extents, gap)) {
    return geometryFailure('Linear extent and gap geometry must compose to a finite content extent.')
  }
  return ok(freezeState({ domain, extents, axis, flow, gap, crossOffset, crossExtent, generation: 0 }))
}

export function setLinearCrossExtent<ID extends StableID>(
  state: LinearLayoutState<ID>,
  crossExtent: number,
  invalidateMeasurements = false,
): LinearLayoutState<ID> {
  return unwrap(trySetLinearCrossExtent(state, crossExtent, invalidateMeasurements))
}

export function trySetLinearCrossExtent<ID extends StableID>(
  state: LinearLayoutState<ID>,
  crossExtent: number,
  invalidateMeasurements = false,
): VirtualResult<LinearLayoutState<ID>> {
  if (!finiteNonNegative(crossExtent)) {
    return geometryFailure('Linear cross extent must be finite and non-negative.')
  }
  if (state.crossExtent === crossExtent) return ok(state)
  const generation = nextGeneration(state.generation)
  if (!generation.ok) return generation
  return ok(freezeState({
    ...state,
    crossExtent,
    extents: invalidateMeasurements ? invalidateExactExtents(state.extents) : state.extents,
    generation: generation.value,
  }))
}

export function snapshotLinearLayout<ID extends StableID>(
  state: LinearLayoutState<ID>,
): LinearLayoutSnapshot<ID> {
  const extents = state.extents.slice(0, state.extents.size)
  if (extents === null)
    throw new Error('Internal invariant breach: linear extent range is invalid.')
  return Object.freeze({
    schemaVersion: 1,
    kind: 'linear',
    ids: Object.freeze([...state.domain.ids]),
    sequenceMaxItems: state.domain.maxItems,
    sequenceMaxIDCodeUnits: state.domain.maxIDCodeUnits,
    extents,
    extentMaxItems: state.extents.maxItems,
    axis: state.axis,
    flow: state.flow,
    gap: state.gap,
    crossOffset: state.crossOffset,
    crossExtent: state.crossExtent,
    generation: state.generation,
  })
}

export function restoreLinearLayout<ID extends StableID>(
  snapshot: LinearLayoutSnapshot<ID>,
): LinearLayoutState<ID> {
  return unwrap(tryRestoreLinearLayout(snapshot))
}

export function tryRestoreLinearLayout<ID extends StableID>(
  snapshot: LinearLayoutSnapshot<ID>,
): VirtualResult<LinearLayoutState<ID>> {
  if (!validSnapshotHeader(snapshot)) return snapshotFailure()
  const domain = tryCreateSequence(snapshot.ids, {
    maxItems: snapshot.sequenceMaxItems,
    maxIDCodeUnits: snapshot.sequenceMaxIDCodeUnits,
  })
  if (!domain.ok) return domain
  const extents = tryCreateExtentIndex(snapshot.extents, {
    maxItems: snapshot.extentMaxItems,
  })
  if (!extents.ok) return extents
  const restored = tryCreateLinearLayout(domain.value, extents.value, snapshot)
  if (!restored.ok) return restored
  return ok(freezeState({ ...restored.value, generation: snapshot.generation }))
}

export function queryLinearLayout<ID extends StableID>(state: LinearLayoutState<ID>, input: VirtualQueryInput): VirtualLayoutPlan<ID> {
  return unwrap(tryQueryLinearLayout(state, input))
}

export function tryQueryLinearLayout<ID extends StableID>(state: LinearLayoutState<ID>, input: VirtualQueryInput): VirtualResult<VirtualLayoutPlan<ID>> {
  const base: LinearWindowBase | undefined = input.prefetch === undefined && input.measurementRepair === undefined
    ? undefined : { start: 0, end: 0, bounds: input.viewport }
  const window = resolveLinearWindow(state, input, base)
  if (!window.ok) return window
  const { viewport, renderBounds } = window.value
  const placements: VirtualPlacement<ID>[] = []
  const extents = state.extents.slice(window.value.renderStart, window.value.renderEnd)
  if (extents === null) return fail('construction', 'virtual-layout-domain-mismatch', 'Linear render range must belong to the extent domain.')
  let logicalStart = (state.extents.offsetAt(window.value.renderStart) ?? 0) + state.gap * window.value.renderStart
  let extra = 0
  for (let local = 0; local < extents.length; local += 1) {
    const index = window.value.renderStart + local
    if (local > 0 && index === base?.start) {
      logicalStart = (state.extents.offsetAt(index) ?? 0) + state.gap * index
    }
    const id = state.domain.at(index)
    const extent = extents[local]!
    const value = extentValue(extent)
    const rect = linearPlacementRect(state, logicalStart, value)
    logicalStart += value + state.gap
    if (id === null || !placedIn(rect, renderBounds)) continue
    const inBase = base === undefined || (index >= base.start && index < base.end && placedIn(rect, base.bounds))
    if (!inBase && base?.maxExtra !== undefined && ++extra > base.maxExtra) {
      return tryQueryLinearLayout(state, { viewport, ...(input.overscan === undefined ? {} : { overscan: input.overscan }),
        ...(input.measurementRepair === undefined ? {} : { measurementRepair: input.measurementRepair }) })
    }
    placements.push(Object.freeze({ id, index, rect: Object.freeze(rect), visible: inBase && placedIn(rect, viewport) }))
  }
  const frozen = Object.freeze(placements)
  return ok(Object.freeze({ generation: state.generation, contentSize: window.value.contentSize, viewport, renderBounds, placements: frozen, anchor: anchorForPlan(viewport, frozen) }))
}

export function queryLinearWindow<ID extends StableID>(state: LinearLayoutState<ID>, input: VirtualQueryInput): LinearLayoutWindow {
  return unwrap(tryQueryLinearWindow(state, input))
}

export function tryQueryLinearWindow<ID extends StableID>(state: LinearLayoutState<ID>, input: VirtualQueryInput): VirtualResult<LinearLayoutWindow> {
  return resolveLinearWindow(state, input)
}

function resolveLinearWindow<ID extends StableID>(
  state: LinearLayoutState<ID>, input: VirtualQueryInput, ordinary?: LinearWindowBase,
): VirtualResult<LinearLayoutWindow> {
  const normalized = normalizeQuery(input)
  if (!normalized.ok) return normalized
  const range = (bounds: VirtualRect): { readonly start: number; readonly end: number } => {
    const start = mainStart(state.axis, bounds)
    return trackRange(state.extents, state.gap, state.flow, start, start + mainExtent(state.axis, bounds))
  }
  let renderBounds = normalized.value.renderBounds
  let render = range(renderBounds)
  const prefetch = normalized.value.prefetch
  const baseBounds = prefetch?.baseBounds ?? renderBounds
  const base = prefetch === undefined ? render : range(baseBounds)
  if (ordinary !== undefined) {
    ordinary.start = base.start
    ordinary.end = base.end
    ordinary.bounds = baseBounds
    if (prefetch !== undefined) ordinary.maxExtra = prefetch.maxItems
  }
  if (prefetch !== undefined) {
    const crossAxis = state.axis === 'vertical' ? 'horizontal' : 'vertical'
    const crossStart = mainStart(crossAxis, prefetch.baseBounds)
    const sharesCrossAxis = crossStart < state.crossOffset + state.crossExtent
      && state.crossOffset < crossStart + mainExtent(crossAxis, prefetch.baseBounds)
    const baseCount = sharesCrossAxis ? base.end - base.start : 0
    if (render.end - render.start - baseCount > prefetch.maxItems) {
      render = base
      renderBounds = prefetch.baseBounds
    }
  }
  const visible = range(normalized.value.viewport)
  const measuredExtent = (state.axis === 'vertical' ? input.measurementRepair?.y : input.measurementRepair?.x)?.measured
  const viewportExtent = mainExtent(state.axis, normalized.value.viewport)
  if (measuredExtent !== undefined && Number.isFinite(measuredExtent) && measuredExtent > 0
    && viewportExtent > 0 && visible.start < visible.end) {
    const count = Math.min(64, Math.ceil(2 * viewportExtent / measuredExtent) + 2)
    const start = state.flow === 'forward' ? visible.start : Math.max(0, visible.end - count)
    const end = state.flow === 'forward' ? Math.min(state.extents.size, visible.start + count) : visible.end
    if (start < render.start || end > render.end) {
      const span = trackSpan(state.extents, state.gap, state.flow, start, end - start)
      if (span !== null) {
        const first = Math.min(mainStart(state.axis, renderBounds), span.start)
        const last = Math.max(mainStart(state.axis, renderBounds) + mainExtent(state.axis, renderBounds), span.start + span.extent)
        renderBounds = Object.freeze(state.axis === 'vertical'
          ? { ...renderBounds, y: first, height: last - first }
          : { ...renderBounds, x: first, width: last - first })
        render = { start: Math.min(start, render.start), end: Math.max(end, render.end) }
        if (ordinary?.maxExtra !== undefined) ordinary.maxExtra += count
      }
    }
  }
  return ok(Object.freeze({
    generation: state.generation,
    contentSize: sizeOf(state),
    viewport: normalized.value.viewport,
    renderBounds,
    renderStart: render.start,
    renderEnd: render.end,
    visibleStart: visible.start,
    visibleEnd: visible.end,
  }))
}

function tryLinearAnchor<ID extends StableID>(
  state: LinearLayoutState<ID>, viewport: VirtualRect,
): VirtualResult<VirtualAnchor<ID> | null> {
  const window = tryQueryLinearWindow(state, { viewport })
  if (!window.ok) return window
  const { renderBounds, renderStart: start, renderEnd: end } = window.value
  if (start >= end) return ok(null)
  let logicalStart = (state.extents.offsetAt(start) ?? 0) + state.gap * start
  const forward = state.flow === 'forward'
  const first = extentValue(state.extents.extentAt(start)!)
  const firstRect = linearPlacementRect(state, logicalStart, first)
  let index = placedIn(firstRect, viewport) && placedIn(firstRect, renderBounds) ? start : -1
  let anchor = index === -1 ? null : firstRect
  if (anchor === null || !forward) {
    logicalStart += first + state.gap
    const extents = state.extents.slice(start + 1, end)!
    for (let local = 0; local < extents.length; local++) {
      const value = extentValue(extents[local]!)
      const rect = linearPlacementRect(state, logicalStart, value)
      logicalStart += value + state.gap
      if (!placedIn(rect, viewport) || !placedIn(rect, renderBounds)
        || (anchor !== null && mainStart(state.axis, anchor) <= mainStart(state.axis, rect))) continue
      anchor = rect
      index = start + 1 + local
      if (forward) break
    }
  }
  if (anchor === null) return ok(null)
  const id = state.domain.at(index)
  return ok(id === null ? null : Object.freeze({ id,
    viewportOffset: Object.freeze({ x: anchor.x - viewport.x, y: anchor.y - viewport.y }) }))
}

export function applyLinearMeasurements<ID extends StableID>(state: LinearLayoutState<ID>, batch: VirtualMeasurementBatch<LinearMeasurement, ID>): VirtualLayoutMutation<LinearLayoutState<ID>> {
  return unwrap(tryApplyLinearMeasurements(state, batch))
}

export function tryApplyLinearMeasurements<ID extends StableID>(state: LinearLayoutState<ID>, batch: VirtualMeasurementBatch<LinearMeasurement, ID>): VirtualResult<VirtualLayoutMutation<LinearLayoutState<ID>>> {
  return asTransitionRejection(measureLinear(state, batch))
}

function measureLinear<ID extends StableID>(state: LinearLayoutState<ID>, batch: VirtualMeasurementBatch<LinearMeasurement, ID>): VirtualResult<VirtualLayoutMutation<LinearLayoutState<ID>>> {
  const refused = measurementBatchFailure(batch, state.generation)
  if (refused !== null) return refused
  if (batch.measurements.length === 0) return noOp(state)
  const anchor = batch.anchor
  const updated = state.extents.update(batch.measurements as readonly ExtentUpdate[])
  if (!updated.ok) return updated
  if (updated.value === state.extents) return noOp(state)
  const generation = nextGeneration(state.generation)
  if (!generation.ok) return generation
  const before = anchorRect(state, anchor)
  const next = freezeState({ ...state, extents: updated.value, generation: generation.value })
  const after = anchorRect(next, anchor)
  let measuredExtent: number | undefined
  let previous = 0
  if (before !== null && after !== null) {
    previous = mainExtent(state.axis, before)
    const current = mainExtent(state.axis, after)
    const shrink = state.extents.totalExtent - next.extents.totalExtent
    // Prefer the actual anchor size. A large shrink in neighbouring rows can
    // also leave the window short even when the anchor's own size is unchanged.
    if (current > 0 && previous >= 2 * current) measuredExtent = current
    else if (previous > 0 && shrink >= previous / 2) {
      measuredExtent = Math.max(1, previous - shrink / batch.measurements.length)
    }
  }
  const measurementRepair = measuredExtent === undefined ? undefined
    : Object.freeze({ [state.axis === 'vertical' ? 'y' : 'x']: Object.freeze({ previous, measured: measuredExtent }) })
  return ok(Object.freeze({ state: next, scrollDelta: anchorDelta(before, after),
    ...(measurementRepair === undefined ? {} : { measurementRepair }) }))
}

export function applyLinearPatch<ID extends StableID>(state: LinearLayoutState<ID>, input: LinearPatch<ID>, anchor: VirtualAnchor<ID> | null = null): VirtualLayoutMutation<LinearLayoutState<ID>> {
  return unwrap(tryApplyLinearPatch(state, input, anchor))
}

export function tryApplyLinearPatch<ID extends StableID>(state: LinearLayoutState<ID>, input: LinearPatch<ID>, anchor: VirtualAnchor<ID> | null = null): VirtualResult<VirtualLayoutMutation<LinearLayoutState<ID>>> {
  return asTransitionRejection(patchLinear(state, input, anchor))
}

function patchLinear<ID extends StableID>(state: LinearLayoutState<ID>, input: LinearPatch<ID>, anchor: VirtualAnchor<ID> | null): VirtualResult<VirtualLayoutMutation<LinearLayoutState<ID>>> {
  if (!isRecord(input) || !isSequencePatch(input.patch) || (input.insertedExtents !== undefined && !Array.isArray(input.insertedExtents))) {
    return fail('transition-rejection', 'virtual-layout-mutation-invalid', 'A linear patch requires a sequence patch and a list of extents.', { input })
  }
  const inserted = input.insertedExtents ?? []
  if (input.patch.type === 'splice' && inserted.length !== input.patch.inserted.length) return fail('transition-rejection', 'virtual-layout-inserted-extents-mismatch', 'Every inserted identity requires one extent.')
  if (input.patch.type === 'move' && inserted.length !== 0) return fail('transition-rejection', 'virtual-layout-inserted-extents-mismatch', 'Move patches cannot insert extents.')
  const domain = tryApplySequencePatch(state.domain, input.patch)
  if (!domain.ok) return domain
  if (domain.value === state.domain && inserted.length === 0) return noOp(state)
  const extents = input.patch.type === 'splice'
    ? state.extents.splice(input.patch.index, input.patch.deleteCount, inserted)
    : state.extents.move(input.patch.from, input.patch.to, input.patch.count)
  if (!extents.ok) return extents
  const generation = nextGeneration(state.generation)
  if (!generation.ok) return generation
  const next = freezeState({ ...state, domain: domain.value, extents: extents.value, generation: generation.value })
  const activeAnchor = survivingLinearAnchor(state, next, anchor)
  return ok(Object.freeze({
    state: next,
    scrollDelta: anchorDelta(
      anchorRect(state, activeAnchor),
      anchorRect(next, activeAnchor),
    ),
    ...(activeAnchor === anchor ? {} : { anchor: activeAnchor }),
  }))
}

export function linearScrollTarget<ID extends StableID>(state: LinearLayoutState<ID>, id: ID, viewport: VirtualRect, alignment: VirtualScrollAlignment = 'nearest'): VirtualPoint {
  return unwrap(tryLinearScrollTarget(state, id, viewport, alignment))
}

export function tryLinearScrollTarget<ID extends StableID>(state: LinearLayoutState<ID>, id: ID, viewport: VirtualRect, alignment: VirtualScrollAlignment = 'nearest'): VirtualResult<VirtualPoint> {
  const from = scrollTargetViewport(viewport, alignment)
  if (!from.ok) return from
  const canonicalViewport = from.value
  const index = state.domain.indexOf(id)
  const rect = index === null ? null : rectAt(state, index)
  if (rect === null) return fail('transition-rejection', 'virtual-layout-scroll-target-invalid', 'Scroll target must exist in the linear domain.', { id })
  const content = sizeOf(state)
  return ok(Object.freeze(state.axis === 'vertical'
    ? { x: canonicalViewport.x, y: alignedScrollOffset(rect.y, rect.height, canonicalViewport.y, canonicalViewport.height, content.height, alignment) }
    : { x: alignedScrollOffset(rect.x, rect.width, canonicalViewport.x, canonicalViewport.width, content.width, alignment), y: canonicalViewport.y }))
}

export function linearRectAt<ID extends StableID>(state: LinearLayoutState<ID>, index: number): VirtualRect | null {
  return rectAt(state, index)
}

export function collectionWindowEventForLinearPlan<ID extends StableID>(
  plan: VirtualLayoutPlan<ID>,
  collection: CollectionWindowState<ID>,
  loadedDomain: Sequence<ID>,
): VirtualResult<CollectionWindowEvent<ID> | null> {
  if (loadedDomain.size !== collection.size) return fail('transition-rejection', 'virtual-layout-window-mismatch', 'Loaded identity domain must match the collection window size.')
  if (collection.pending !== null) return ok(null)
  const endless = collection.total === null
  if (plan.placements.length === 0 && !(endless && collection.size === 0)) return ok(null)
  let renderStart = Number.MAX_SAFE_INTEGER
  let renderEnd = 0
  let visibleStart = Number.MAX_SAFE_INTEGER
  for (const placement of plan.placements) {
    renderStart = Math.min(renderStart, placement.index)
    renderEnd = Math.max(renderEnd, placement.index + 1)
    if (placement.visible) visibleStart = Math.min(visibleStart, placement.index)
  }
  const loadedEnd = collection.start + collection.size
  const needsBefore = renderStart < collection.start
  // With an unknown total the layout holds nothing past the loaded items, so reaching their end is what asks for more.
  const needsAfter = renderEnd > loadedEnd || (endless && (collection.size === 0 || renderEnd === loadedEnd))
  const direction = visibleStart < collection.start || (needsBefore && !needsAfter) ? 'before' : needsAfter ? 'after' : null
  if (direction === null || !canRequestCollectionWindow(collection, direction)) return ok(null)
  const anchor = direction === 'before' ? loadedDomain.at(0) : loadedDomain.at(loadedDomain.size - 1)
  return ok({ type: 'request-window', direction, anchor })
}

function linearPlacementRect<ID extends StableID>(state: LinearLayoutState<ID>, logicalStart: number, value: number): VirtualRect {
  const start = state.flow === 'forward' ? logicalStart : mainContentExtent(state) - logicalStart - value
  return state.axis === 'vertical'
    ? { x: state.crossOffset, y: start, width: state.crossExtent, height: value }
    : { x: start, y: state.crossOffset, width: value, height: state.crossExtent }
}

function rectAt<ID extends StableID>(state: LinearLayoutState<ID>, index: number): VirtualRect | null {
  const span = trackSpan(state.extents, state.gap, state.flow, index, 1)
  if (span === null) return null
  return state.axis === 'vertical'
    ? Object.freeze({ x: state.crossOffset, y: span.start, width: state.crossExtent, height: span.extent })
    : Object.freeze({ x: span.start, y: state.crossOffset, width: span.extent, height: state.crossExtent })
}

function anchorRect<ID extends StableID>(state: LinearLayoutState<ID>, anchor: VirtualAnchor<ID> | null | undefined): VirtualRect | null {
  if (anchor === null || anchor === undefined) return null
  const index = state.domain.indexOf(anchor.id)
  return index === null ? null : rectAt(state, index)
}

function survivingLinearAnchor<ID extends StableID>(
  previous: LinearLayoutState<ID>,
  next: LinearLayoutState<ID>,
  anchor: VirtualAnchor<ID> | null | undefined,
): VirtualAnchor<ID> | null {
  if (anchor === null || anchor === undefined) return null
  if (next.domain.indexOf(anchor.id) !== null) return anchor
  const anchorIndex = previous.domain.indexOf(anchor.id)
  if (anchorIndex === null) return null
  const after = nearestSurvivor(previous, next, anchorIndex, 1)
  const afterIndex = after === null ? next.domain.size : next.domain.indexOf(after)!
  const before = afterIndex === 0 ? null : nearestSurvivor(previous, next, anchorIndex, -1)
  // Entries that now stand between the surviving neighbours replaced the anchor where it stood. Content that
  // arrives at the viewport is not content before it, so the viewport keeps its offset from the surviving entry
  // that lies physically above the slot (the lower index going forward, the higher index in a reverse flow),
  // and with none there it is not corrected. A plain removal keeps following the entry after the anchor.
  const replaced = afterIndex - (before === null ? -1 : next.domain.indexOf(before)!) > 1
  const id = replaced ? previous.flow === 'forward' ? before : after : after ?? before
  if (id === null) return null
  // The survivor sits where it did before the patch, so its offset in the viewport follows from the anchor's.
  const from = rectAt(previous, anchorIndex)
  const to = rectAt(previous, previous.domain.indexOf(id)!)
  return Object.freeze({ id, viewportOffset: from === null || to === null ? anchor.viewportOffset
    : Object.freeze({ x: anchor.viewportOffset.x + to.x - from.x, y: anchor.viewportOffset.y + to.y - from.y }) })
}

function nearestSurvivor<ID extends StableID>(previous: LinearLayoutState<ID>, next: LinearLayoutState<ID>, from: number, step: 1 | -1): ID | null {
  for (let index = from + step; index >= 0 && index < previous.domain.size; index += step) {
    const id = previous.domain.at(index)
    if (id !== null && next.domain.indexOf(id) !== null) return id
  }
  return null
}

function anchorDelta(before: VirtualRect | null, after: VirtualRect | null): VirtualPoint { return before === null || after === null ? ZERO_POINT : pointDelta(before, after) }
function mainContentExtent<ID extends StableID>(state: LinearLayoutState<ID>): number { return trackContentExtent(state.extents, state.gap) }
function sizeOf<ID extends StableID>(state: LinearLayoutState<ID>): { readonly width: number; readonly height: number } {
  const main = mainContentExtent(state)
  return Object.freeze(state.axis === 'vertical' ? { width: state.crossOffset + state.crossExtent, height: main } : { width: main, height: state.crossOffset + state.crossExtent })
}
function mainStart(axis: LinearAxis, rect: VirtualRect): number { return axis === 'vertical' ? rect.y : rect.x }
function mainExtent(axis: LinearAxis, rect: VirtualRect): number { return axis === 'vertical' ? rect.height : rect.width }
function nextGeneration(generation: number): VirtualResult<number> { return generation === Number.MAX_SAFE_INTEGER ? fail('resource-rejection', 'virtual-layout-generation-exhausted', 'Layout generation reached the safe-integer ceiling.') : ok(generation + 1) }
function freezeState<ID extends StableID>(state: Omit<LinearLayoutState<ID>, typeof linearLayoutStateBrand>): LinearLayoutState<ID> {
  Object.defineProperty(state, linearLayoutStateBrand, { value: true })
  return Object.freeze(state) as LinearLayoutState<ID>
}
function validSnapshotHeader<ID extends StableID>(snapshot: LinearLayoutSnapshot<ID>): boolean {
  return snapshot !== null
    && typeof snapshot === 'object'
    && snapshot.schemaVersion === 1
    && snapshot.kind === 'linear'
    && Array.isArray(snapshot.ids)
    && Array.isArray(snapshot.extents)
    && Number.isSafeInteger(snapshot.sequenceMaxItems)
    && snapshot.sequenceMaxItems >= snapshot.ids.length
    && Number.isSafeInteger(snapshot.sequenceMaxIDCodeUnits)
    && snapshot.sequenceMaxIDCodeUnits > 0
    && Number.isSafeInteger(snapshot.generation)
    && snapshot.generation >= 0
    && Number.isSafeInteger(snapshot.extentMaxItems)
    && snapshot.extentMaxItems >= snapshot.extents.length
}
function snapshotFailure<T>(): VirtualResult<T> { return fail('construction', 'virtual-layout-snapshot-invalid', 'Linear layout snapshot is invalid.') }
function finiteNonNegative(value: number): boolean { return Number.isFinite(value) && value >= 0 }
function geometryFailure<T>(message: string): VirtualResult<T> { return fail('construction', 'virtual-layout-geometry-invalid', message) }
