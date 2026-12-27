import {
  CHART_CELL_STRIDE,
  CHART_POINT_STRIDE,
  CHART_RECTANGLE_STRIDE,
  getChartDataBatch,
  type ChartProjection,
  type ChartProjectionBatch,
} from '../projection/project.js'
import type { ChartPlotRect } from '../layout/layout.contracts.js'
import {
  categoryTravel,
  mapAxis,
  sameChartAxes,
  sameChartAxis,
  stillAxis,
  timeWindowShift,
  tweenAxis,
  type AxisMap,
  type AxisMaps,
  type AxisTween,
} from './axis-tween.js'
import { bodyBatches, tweenBodies } from './body-tween.js'
import {
  DRAWN_ONLY_INDEX,
  getChartFrameDatumID,
  getChartFrameLayerID,
  retainMark,
  type ChartFrame,
  type ChartFrameAxisLayout,
  type ChartFrameBatch,
  type ChartFrameDeparture,
} from './chart-frame.js'
import { chartEaseInOut, mix } from './easing.js'
import {
  barStart,
  batchGeometry,
  blendValues,
  carryBatch,
  carryColors,
  copyColor,
  departingMarks,
  fadeBatch,
  recolor,
  sameNumbers,
  slideCategoryLine,
  slideLineWindow,
  tweenCompoundMarks,
  tweenPolygonMembership,
  unbrokenPath,
  withoutDraw,
  type BatchOf,
  type BatchTween,
} from './mark-tween.js'
import { tweenRadial } from './radial-tween.js'
import { tweenShares } from './share-tween.js'
import { tweenTiles } from './tile-tween.js'
import type { StableID } from '@sectile/core'
import { rectanglesIntersect } from '@sectile/core/geometry'

/**
 * How many leaving batches a frame draws at least. Above it, two for each batch of the chart. Motions that are
 * interrupted again and again would otherwise pile up batches without an end.
 */
const MINIMUM_EXIT_LIMIT = 8

export interface FrameTweenOptions {
  /** Whether the change ends a navigation of the view, so an axis that jumped away does not slide. */
  readonly navigating: boolean
  /** The axis whose slide this tween interrupts. */
  readonly scrollingAxisID?: StableID | undefined
}

export function sameChartViewport(first: ChartFrame, second: ChartFrame): boolean {
  return first.viewport.width === second.viewport.width
    && first.viewport.height === second.viewport.height
    && first.viewport.devicePixelRatio === second.viewport.devicePixelRatio
}

/**
 * Everything between two frames, by eased progress. Undefined where there is nothing to move or no way to do so.
 * Planning reads each mark of both frames once, and every step writes the same buffers.
 */
export function tweenChartFrame(previous: ChartFrame, next: ChartFrame, options: FrameTweenOptions): ((progress: number) => ChartFrame) | undefined {
  if (!sameChartViewport(previous, next) || previous.coordinate !== next.coordinate) return undefined
  const { navigating, scrollingAxisID } = options
  const oldAxes = new Map(previous.layout?.axes.map((axis) => [axis.axis.id, axis]))
  // A distant reset has no shared window to slide through.
  if (navigating && next.layout?.axes.some(({ axis, descriptor }) => {
    const before = oldAxes.get(axis.id)
    if (axis.orientation !== 'x' || axis.scale === 'categorical' || before?.axis.scale !== axis.scale) return false
    const from = before.descriptor.geometryDomain
    const to = descriptor.geometryDomain
    return from.maximum <= to.minimum || to.maximum <= from.minimum
  })) return undefined

  const layout = next.layout
  const previousPlot = previous.layout?.plot
  const axes = layout?.axes.map((axis): AxisTween => {
    const old = oldAxes.get(axis.axis.id)
    return old && previousPlot && old.axis.orientation === axis.axis.orientation
      ? tweenAxis(old, axis, previousPlot)
      : () => axis
  })
  /** How the axes of a layer carry what joins or leaves. Where several axes could be meant, nothing moves. */
  const carry = (frame: ChartFrame, batch: ChartFrameBatch, joins: boolean): AxisMaps => {
    const layer = (batch.departing ?? frame).definition?.layers[batch.layerIndex]
    // Batches that leave shift the slots of a frame on its way, so only a frame at rest finds its data by them.
    const data = frame.progress === undefined && !batch.departing ? getChartDataBatch(frame, batch) : undefined
    const map = (orientation: 'x' | 'y', id: StableID | undefined): AxisMap => {
      const find = (owner: ChartFrame): ChartFrameAxisLayout | undefined => {
        const candidates = owner.layout?.axes.filter(({ axis }) => id === undefined ? axis.orientation === orientation : axis.id === id)
        return candidates?.length === 1 ? candidates[0] : undefined
      }
      const before = find(previous)
      const after = find(next)
      return joins ? mapAxis(after, before) : mapAxis(before, after)
    }
    return { x: map('x', layer?.xAxis ?? data?.xAxisID), y: map('y', layer?.yAxis ?? data?.yAxisID) }
  }
  const previousBatches = new Map<string, ChartFrameBatch>()
  // What leaves, the earliest first, so a limit gives up the faintest. It stays above the batches it was drawn above:
  // `above` counts the batches of the next frame below it, and `order` is its place among the others there.
  const exits: { readonly key: string; readonly tween: BatchTween; readonly above: number; readonly order: number }[] = []
  const places = new Map<string, { readonly above: number; readonly order: number }>()
  const nextPlaces = new Map(next.batches.map((batch, index) => [batchKey(next, batch), index + 1]))
  const keepExit = (key: string, tween: BatchTween, place = places.get(key)!): void => {
    // A new target can arrive while both paths of the fade before are still visible.
    const earlier = exits.filter((exit) => exit.key === key)
    if (earlier.length > 1) exits.splice(exits.indexOf(earlier[0]!), 1)
    exits.push({ key, tween, ...place })
  }
  const radial = tweenRadial(previous, next)
  /** Fades a batch out where its axes or its spokes take it. */
  const withdraw = (batch: ChartFrameBatch, departing = batch.departing): BatchTween => {
    const series = radial?.series(batch, undefined)
    return series ? (progress) => ({ ...series(progress), departing, batchOpacity: mix(batch.batchOpacity ?? 1, 0, progress) })
      : carryBatch(fadeBatch(batch, 0, departing), batch, carry(previous, batch, false))
  }
  // Slices and tiles that still close make room for those of the next frame together with the ones that leave now.
  const closing = new Map<string, ChartFrameBatch[]>()
  const stillClosing = <Type extends 'arc' | 'rectangle'>(key: string, type: Type) =>
    (closing.get(key) ?? []).filter((batch): batch is BatchOf<Type> => batch.type === type)
  let above = 0
  for (const [order, batch] of previous.batches.entries()) {
    const key = batchKey(previous, batch)
    if (batch.departing && dividesWhole(batch) && nextPlaces.has(key) && dividesWhole(next.batches[nextPlaces.get(key)! - 1]!)) {
      closing.set(key, [...closing.get(key) ?? [], batch])
      continue
    }
    if (batch.departing) {
      keepExit(key, withdraw(batch), { above, order })
      continue
    }
    previousBatches.set(key, batch)
    places.set(key, { above, order })
    above = Math.max(above, nextPlaces.get(key) ?? 0)
  }
  /** Marks that leave a batch which stays are drawn above it, where a part of a whole does not vanish behind it. */
  const aboveOwnBatch = (key: string) => ({ above: nextPlaces.get(key)!, order: -1 })
  const previousBatchCount = previousBatches.size
  const departure = (key: string, batch: ChartFrameBatch): ChartFrameDeparture => ({
    key, identities: previous.identities, definition: previous.definition, layerID: getChartFrameLayerID(previous, batch),
  })
  const retire = (key: string, batch: ChartFrameBatch, place?: ReturnType<typeof aboveOwnBatch>): void => {
    if ((batch.batchOpacity ?? 1) <= 0) return
    keepExit(key, withdraw(batch, departure(key, batch)), place)
  }

  let moves = false
  const resume = (tween: BatchTween, from: number | undefined): BatchTween =>
    from === undefined || from === 1 ? tween : (progress) => ({ ...tween(progress), batchOpacity: mix(from, 1, progress) })
  const bodies = new Map<ChartProjectionBatch, BatchTween>()
  for (const source of next.batches) {
    const batches = bodyBatches(source, next.batches)
    if (!batches) continue
    moves = true
    const oldStrokes = previousBatches.get(batchKey(next, source))
    const old = oldStrokes && bodyBatches(oldStrokes, [...previousBatches.values()])
    const { staying, leaving } = tweenBodies({ frame: previous, batches: old }, { frame: next, batches },
      { enter: carry(next, source, true), leave: oldStrokes ? carry(previous, oldStrokes, false) : { x: stillAxis, y: stillAxis } })
    for (const part of ['body', 'strokes'] as const) {
      const batch = batches[part]
      const tween = staying[part]
      if (!batch || !tween) continue
      const key = batchKey(next, batch)
      const before = old?.[part]
      const opacity = before?.batchOpacity ?? 1
      bodies.set(batch, resume(tween, opacity))
      if (!before) continue
      previousBatches.delete(key)
      const exit = leaving?.[part]
      const departing = departure(key, before)
      if (exit && opacity > 0) keepExit(key, (progress) => ({ ...exit(progress), departing, batchOpacity: mix(opacity, 0, progress) }), aboveOwnBatch(key))
    }
  }
  const tweenBatch = (source: ChartProjectionBatch): BatchTween => {
    const body = bodies.get(source)
    if (body) return body
    const batchID = batchKey(next, source)
    const previousSource = previousBatches.get(batchID)
    previousBatches.delete(batchID)
    const series = radial?.series(previousSource, source)
    if (series) {
      moves = true
      return resume(series, previousSource ? previousSource.batchOpacity : 0)
    }
    // An unbroken segment list draws the same path as its points, so it can move like a plain line.
    const plainPath = source.type === 'polyline' && (!source.draw || unbrokenPath(source))
      && (previousSource?.type !== 'polyline' || !previousSource.draw || unbrokenPath(previousSource))
    const batch = plainPath ? withoutDraw(source) : source
    const previousBatch = plainPath && previousSource ? withoutDraw(previousSource) : previousSource
    const fadeIn = (): BatchTween => fadeBatch({ ...batch, batchOpacity: 0 }, 1)
    const resumeOpacity = (tween: BatchTween): BatchTween => resume(tween, previousBatch?.batchOpacity)
    if (batch.type === 'polygon' || (batch.type === 'polyline' && (batch.draw || (previousBatch?.type === 'polyline' && previousBatch.draw)))) {
      moves = true
      const compound = !previousBatch?.markOpacity && tweenCompoundMarks(previous, previousBatch, next, batch)
      if (compound) return resumeOpacity(compound)
      if (previousBatch?.type === 'polygon' && batch.type === 'polygon') {
        const membership = tweenPolygonMembership(previous, previousBatch, next, batch)
        if (membership) {
          if (membership.exit) retire(batchID, membership.exit, aboveOwnBatch(batchID))
          return resumeOpacity(membership.draw)
        }
      }
      // A changing path can crossfade independently of compatible geometry in other parts.
      if (previousBatch) retire(batchID, previousBatch)
      return fadeIn()
    }
    const geometry = batchGeometry(batch)
    if (!geometry) return () => batch
    if (batch.type === 'cell' && (batch.reduction || (previousBatch?.type === 'cell' && previousBatch.reduction))) {
      // A cell that sums up several datums has no identity to follow, so the two pictures crossfade.
      if (previousBatch?.type === 'cell' && sameNumbers(previousBatch.cells, batch.cells)) return resumeOpacity(() => batch)
      if (previousBatch) retire(batchID, previousBatch)
      moves = true
      return fadeIn()
    }

    const previousGeometry = previousBatch?.type === batch.type ? batchGeometry(previousBatch) : undefined
    const oldPositions = new Map<StableID, { readonly values: Float32Array; readonly offset: number; readonly index: number }>()
    if (previousBatch && previousGeometry) {
      const { values, stride } = previousGeometry
      for (let offset = 0; offset < values.length; offset += stride) {
        const index = offset / stride
        const id = getChartFrameDatumID(previous, previousBatch, index)
        if (id !== undefined) oldPositions.set(id, { values, offset, index })
      }
    }
    const data = getChartDataBatch(next, source)
    // Bars placed in pixels carry no data geometry, so their layer names the axes.
    const layer = next.definition?.layers[source.layerIndex]
    const x = layout?.axes.find(({ axis }) => axis.id === (data?.xAxisID ?? layer?.xAxis))
      ?? layout?.axes.find(({ axis }) => axis.orientation === 'x')
    const y = layout?.axes.find(({ axis }) => axis.id === (data?.yAxisID ?? layer?.yAxis))
      ?? layout?.axes.find(({ axis }) => axis.orientation === 'y')
    const travelOf = (axis: ChartFrameAxisLayout | undefined): number => axis
      ? categoryTravel(oldAxes.get(axis.axis.id), axis, axis.axis.id === scrollingAxisID) : 0
    const bar = batch.type === 'rectangle' && batch.hit !== 'exact'
    const horizontal = batch.type === 'rectangle' && batch.hit ? batch.hit === 'category-y' : y?.axis.scale === 'categorical'
    const categoryAxis = horizontal ? y : x
    const valueAxis = horizontal ? x : y
    const categoricalBars = bar && categoryAxis?.axis.scale === 'categorical'
    const categoryOffset = horizontal ? 1 : 0
    const valueOffset = horizontal ? 0 : 1
    const zero = bar ? valueAxis?.geometryScale.normalize(0) : undefined
    const oldValueAxis = categoricalBars && valueAxis ? oldAxes.get(valueAxis.axis.id) : undefined
    const easeExistingBars = oldValueAxis && valueAxis && sameChartAxis(oldValueAxis.axis, valueAxis.axis)
    const enter = carry(next, source, true)
    const [enterCategory, enterValue] = horizontal ? [enter.y, enter.x] : [enter.x, enter.y]
    const rawCells = batch.type === 'cell' && !batch.reduction
    const scrollX = rawCells ? travelOf(x) : 0
    const scrollY = rawCells ? travelOf(y) : 0
    const oldX = x && oldAxes.get(x.axis.id)
    const oldY = y && oldAxes.get(y.axis.id)
    const lineData = data?.geometry.type === 'polyline' ? data.geometry.positions : undefined
    const shift = oldX && x ? timeWindowShift(oldX, x) : undefined
    const movingLineWindow = batch.type === 'polyline' && oldX && x
      && x.axis.scale !== 'categorical' && oldX.axis.scale === x.axis.scale
      && (navigating || (shift !== undefined && (shift !== 0 || previousBatch?.lineData !== undefined)))
    const lineScroll = (batch.type === 'polyline' || batch.type === 'point') && x?.axis.scale === 'categorical'
      && y?.axis.scale !== 'categorical' && previous.generation !== next.generation ? travelOf(x) : 0
    if (lineScroll && batch.type === 'polyline' && previousBatch?.type === 'polyline') {
      const slide = slideCategoryLine(previous, previousBatch, next, batch, { enter, leave: carry(previous, previousBatch, false) })
      if (slide) {
        moves = true
        return resumeOpacity(slide)
      }
    }
    if (batch.type === 'polyline' && previousBatch?.type === 'polyline' && !movingLineWindow) {
      const oldIDs = previousBatch.identityIndices
      const newIDs = batch.identityIndices
      const prefix = oldIDs.length <= newIDs.length
        && oldIDs.every((_, index) => getChartFrameDatumID(previous, previousBatch, index) === next.identities[newIDs[index]!])
      const appending = prefix && oldIDs.length < newIDs.length && batch.offsets.length === 2 && previousBatch.offsets.length === 2
      if (!appending && (!prefix || !sameNumbers(previousBatch.offsets, batch.offsets))) {
        // A removed interior mark rewires the line even when surviving points stay put.
        retire(batchID, previousBatch)
        moves = true
        return fadeIn()
      }
    }
    if (batch.type === 'point' && previousBatch?.type === 'point' && !batch.radii !== !previousBatch.radii) {
      // The host alone knows how large it draws points without a radius, so the two pictures crossfade.
      retire(batchID, previousBatch)
      moves = true
      return fadeIn()
    }
    // Slices and tiles divide one whole, so one that joins opens while the others make room.
    const parts = batch.type === 'arc'
      ? tweenShares(previous, { batch: previousBatch?.type === 'arc' ? previousBatch : undefined, closing: stillClosing(batchID, 'arc') }, next, batch)
      : batch.type === 'rectangle' && batch.holders
        ? tweenTiles(previous, { batch: previousBatch?.type === 'rectangle' ? previousBatch : undefined, closing: stillClosing(batchID, 'rectangle') }, next, batch)
        : undefined
    const { key, stride, values: target } = geometry
    const from = parts?.opening ?? target.slice()
    const colors = previousBatch?.colors && batch.colors?.slice()
    const values = target.slice()
    // A bar grows from its zero, and a bar of a waterfall from the balance before it. That end stays when they turn.
    const zeroOnScreen = zero == null ? undefined : enterValue.at(zero)
    const ends = batch.type === 'rectangle' ? barEnds(next, source) : undefined
    const oldEnds = previousBatch?.type === 'rectangle' ? barEnds(previous, previousBatch) : undefined
    const rises = (offset: number): boolean | undefined => ends && ends[offset + 2]! >= ends[offset]!
    const rose = (index: number): boolean | undefined => {
      const offset = index * stride + valueOffset
      return previousBatch?.turning?.get(index) ?? (oldEnds && offset < oldEnds.length ? oldEnds[offset + 2]! >= oldEnds[offset]! : undefined)
    }
    const turnedBars: number[] = []
    const turning = new Map<number, boolean>()
    const fadeMarks = batch.type === 'point' || batch.type === 'cell' || (batch.type === 'rectangle' && !bar)
    const radii = batch.type === 'point' ? batch.radii?.slice() : undefined
    const opacity = fadeMarks ? new Float32Array(batch.identityIndices.length).fill(1) : undefined
    let hasFadingMarks = false
    const easedBarOffsets: number[] = []
    let anchor: { readonly values: Float32Array; readonly offset: number; readonly index: number } | undefined
    let anchorX: number | undefined
    for (let index = 0; index < target.length; index += stride) {
      const item = index / stride
      const id = next.identities[batch.identityIndices[item]!]
      const known = id !== undefined ? oldPositions.get(id) : undefined
      if (opacity) {
        opacity[item] = known ? previousBatch?.markOpacity?.[known.index] ?? 1 : 0
        hasFadingMarks ||= opacity[item] !== 1
      }
      if (radii && known && previousBatch?.type === 'point' && previousBatch.radii) radii[item] = previousBatch.radii[known.index]!
      if (colors && known && previousBatch?.colors) copyColor(colors, item, previousBatch.colors, known.index)
      if (known) {
        moves = true
        anchor = known
        anchorX = movingLineWindow && lineData ? oldX.scale.normalize(lineData[index]!) ?? undefined : undefined
        for (let offset = 0; offset < stride; offset += 1) from[index + offset] = known.values[known.offset + offset]!
        const offset = index + valueOffset
        // A change to the value axis keeps the existing bars in step with its grid.
        if (easeExistingBars && (from[offset] !== target[offset] || from[offset + 2] !== target[offset + 2])) {
          easedBarOffsets.push(offset)
        }
        if (batch.type !== 'rectangle') continue
        const now = rose(known.index)
        const later = rises(offset)
        // Bars sized in pixels carry no data, and the side of zero they lie on tells the same.
        const turns = now !== undefined && later !== undefined ? now !== later
          : layer?.kind !== 'waterfall' && zero != null && zeroOnScreen !== undefined
            && (target[offset]! + target[offset + 2]! / 2 < zero) !== (from[offset]! + from[offset + 2]! / 2 < zeroOnScreen)
        if (!turns) continue
        // With its ends swapped the bar has a negative size, which reaches zero where the bar turns.
        turnedBars.push(offset)
        if (now !== undefined) turning.set(item, now)
        from[offset]! += from[offset + 2]!
        from[offset + 2]! *= -1
      } else if (batch.type === 'point' || lineScroll) {
        from[index] = enter.x.at(target[index]!)
        from[index + 1] = enter.y.at(target[index + 1]!)
      } else if (batch.type === 'polyline' && anchor && !movingLineWindow && previous.generation !== next.generation) {
        from[index] = anchor.values[anchor.offset]!
        from[index + 1] = anchor.values[anchor.offset + 1]!
      } else if (batch.type === 'polyline') {
        const xValue = movingLineWindow && lineData ? lineData[index] : x?.scale.invert(target[index]!)
        const yValue = movingLineWindow && lineData && y?.axis.scale !== 'categorical'
          ? lineData[index + 1] : y?.scale.invert(target[index + 1]!)
        if (xValue != null) {
          const origin = oldX?.scale.normalize(xValue) ?? target[index]!
          const offset = anchorX !== undefined && anchor ? anchor.values[anchor.offset]! - anchorX : 0
          from[index] = origin + offset
        }
        if (yValue != null) from[index + 1] = oldY?.scale.normalize(yValue) ?? target[index + 1]!
      } else if (bar) {
        moves = true
        const offset = index + valueOffset
        from[offset] = enterValue.at(barStart(target[offset]!, target[offset + 2]!, { rises: rises(offset), zero, horizontal }))
        from[offset + 2] = 0
        const slot = index + categoryOffset
        ;[from[slot], from[slot + 2]] = enterCategory.span(target[slot]!, target[slot + 2]!)
        if (easeExistingBars) easedBarOffsets.push(offset)
      } else if (parts) {
        moves = true
      } else {
        const fills = batch.type === 'cell'
        ;[from[index], from[index + 2]] = enter.x.span(target[index]!, target[index + 2]!, fills)
        ;[from[index + 1], from[index + 3]] = enter.y.span(target[index + 1]!, target[index + 3]!, fills)
      }
    }

    const interpolate = (output: Float32Array, progress: number): void => {
      for (let index = 0; index < target.length; index += 1) output[index] = mix(from[index]!, target[index]!, progress)
      const sizeProgress = chartEaseInOut(progress)
      for (const offset of easedBarOffsets) {
        output[offset] = mix(from[offset]!, target[offset]!, sizeProgress)
        output[offset + 2] = mix(from[offset + 2]!, target[offset + 2]!, sizeProgress)
      }
      for (const offset of turnedBars) {
        const size = output[offset + 2]!
        const item = (offset - valueOffset) / stride
        if (turning.has(item)) turning.set(item, size >= 0 === rises(offset))
        if (size >= 0) continue
        output[offset]! += size
        output[offset + 2] = -size
      }
    }
    const frame = { ...batch, [key]: values, ...(turning.size ? { turning } : {}) }

    if (movingLineWindow && batch.offsets.length === 2 && lineData?.length && y && oldY?.axis.scale === y.axis.scale
      && y.axis.scale !== 'categorical') {
      const slide = slideLineWindow(previous, previousSource, { batch, data: lineData, from, colors: colors ?? batch.colors }, { x, y })
      if (slide) return resumeOpacity(slide)
    }

    if (categoricalBars && previousBatch?.type === 'rectangle' && previous.generation !== next.generation) {
      const leaving = visibleLeavers(previous, previousBatch, next, batch)
      if (leaving.length) {
        moves = true
        const leave = carry(previous, previousBatch, false)
        const [leaveCategory, leaveValue] = horizontal ? [leave.y, leave.x] : [leave.x, leave.y]
        const rows = leaving.map((origin, index) => {
          const rectangle = previousBatch.rectangles.slice(origin * CHART_RECTANGLE_STRIDE, (origin + 1) * CHART_RECTANGLE_STRIDE)
          const end = rectangle.slice()
          ;[end[categoryOffset], end[categoryOffset + 2]] = leaveCategory.span(rectangle[categoryOffset]!, rectangle[categoryOffset + 2]!)
          end[valueOffset] = leaveValue.at(barStart(rectangle[valueOffset]!, rectangle[valueOffset + 2]!, { rises: rose(origin), zero: zeroOnScreen, horizontal }))
          end[valueOffset + 2] = 0
          return { offset: target.length + index * CHART_RECTANGLE_STRIDE, rectangle, end }
        })
        const rectangles = new Float32Array(target.length + leaving.length * CHART_RECTANGLE_STRIDE)
        const { marks, priorColors } = extendMarks(previous, previousBatch, { batch, leaving, colors })
        // A bar that leaves in the middle of a turn keeps the direction it has.
        for (const [index, origin] of leaving.entries()) {
          const now = previousBatch.turning?.get(origin)
          if (now !== undefined) turning.set(batch.identityIndices.length + index, now)
        }
        const drawn = { ...batch, ...marks, rectangles, ...(turning.size ? { turning } : {}) }
        return resumeOpacity(recolor((progress) => {
          interpolate(rectangles, progress)
          const collapse = easeExistingBars ? chartEaseInOut(progress) : progress
          for (const { offset, rectangle, end } of rows) {
            for (const place of [categoryOffset, categoryOffset + 2]) rectangles[offset + place] = mix(rectangle[place]!, end[place]!, progress)
            for (const place of [valueOffset, valueOffset + 2]) rectangles[offset + place] = mix(rectangle[place]!, end[place]!, collapse)
          }
          return drawn
        }, priorColors, marks.colors))
      }
    }
    if (batch.type === 'cell' && (scrollX || scrollY) && previousBatch?.type === 'cell') {
      const leaving = visibleLeavers(previous, previousBatch, next, batch)
      const cells = new Float32Array(target.length + leaving.length * CHART_CELL_STRIDE)
      const { marks, priorColors } = extendMarks(previous, previousBatch, { batch, leaving, colors })
      const drawn = { ...batch, ...marks, cells }
      const leave = carry(previous, previousBatch, false)
      const rows = leaving.map((origin, index) => {
        const cell = previousBatch.cells.slice(origin * CHART_CELL_STRIDE, (origin + 1) * CHART_CELL_STRIDE)
        const end = cell.slice()
        ;[end[0], end[2]] = leave.x.span(cell[0]!, cell[2]!, true)
        ;[end[1], end[3]] = leave.y.span(cell[1]!, cell[3]!, true)
        return { offset: target.length + index * CHART_CELL_STRIDE, cell, end }
      })
      // A new cell that comes in through the edge of the plot need not appear.
      const own = batch.identityIndices.length
      const shares = Float32Array.from(marks.identityIndices, (_, item) => item >= own ? previousBatch.markOpacity?.[leaving[item - own]!] ?? 1
        : opacity?.[item] || (isVisible(from, item * CHART_CELL_STRIDE, previousPlot) ? 0 : 1))
      const markOpacity = shares.some((share) => share !== 1) ? blendValues(shares, shares.map((share, item) => item < own ? 1 : share)) : undefined
      moves = true
      return resumeOpacity(recolor((progress) => {
        interpolate(cells, progress)
        for (const { offset, cell, end } of rows) for (let place = 0; place < CHART_CELL_STRIDE; place += 1) cells[offset + place] = mix(cell[place]!, end[place]!, progress)
        return markOpacity ? { ...drawn, markOpacity: markOpacity(progress) } : drawn
      }, priorColors, marks.colors))
    }
    for (const { batch: left, tween } of parts?.leaving ?? []) {
      const departing = left.departing ?? departure(batchID, left)
      keepExit(batchID, (progress) => ({ ...tween(progress), departing }), aboveOwnBatch(batchID))
    }
    if (!parts && previousBatch && previous.generation !== next.generation) {
      const departing = departingMarks(previous, previousBatch, next, batch)
      if (departing) retire(batchID, departing, aboveOwnBatch(batchID))
    }
    if (batch.type === 'polyline' && !previousBatch && batch.identityIndices.length) {
      moves = true
      return fadeIn()
    }
    moves ||= hasFadingMarks
    const markOpacity = hasFadingMarks && opacity ? blendValues(opacity, new Float32Array(opacity.length).fill(1)) : undefined
    const radiusTween = radii && batch.type === 'point' && batch.radii ? blendValues(radii, batch.radii) : undefined
    return resumeOpacity(recolor((progress) => {
      interpolate(values, progress)
      if (frame.type === 'point' && radiusTween) return { ...frame, radii: radiusTween(progress), markOpacity: markOpacity?.(progress) }
      if (markOpacity) return { ...frame, markOpacity: markOpacity(progress) }
      return frame
    }, colors, batch.colors))
  }

  const tweens = next.batches.map(tweenBatch)
  for (const [key, batch] of previousBatches) retire(key, batch)
  if (!moves && !exits.length && sameChartAxes(previous, next)) return undefined
  const limit = Math.max(MINIMUM_EXIT_LIMIT, 2 * previousBatchCount, 2 * tweens.length)
  const leaving = exits.slice(-limit).sort((first, second) => first.above - second.above || first.order - second.order)
  const drawn: BatchTween[] = []
  let left = 0
  for (let below = 0; below <= tweens.length; below += 1) {
    if (below > 0) drawn.push(tweens[below - 1]!)
    while (leaving[left]?.above === below) drawn.push(leaving[left++]!.tween)
  }

  return (progress) => ({
    ...next,
    ...(layout && axes ? { layout: { ...layout, axes: axes.map((tween) => tween(progress)) } } : {}),
    ...(radial ? { radialGuides: radial.guides(progress) } : {}),
    batches: drawn.map((tween) => tween(progress)),
    progress,
  })
}

/** Whether the marks of a batch divide a space between them, as slices and the tiles of a treemap do. */
function dividesWhole(batch: ChartFrameBatch): boolean {
  return batch.type === 'arc' || (batch.type === 'rectangle' && batch.holders !== undefined)
}

function batchKey(frame: ChartFrame, batch: ChartFrameBatch): string {
  if (batch.departing) return batch.departing.key
  const layer = getChartFrameLayerID(frame, batch)
  return `${batch.type}:${batch.part ?? 0}:${layer === undefined ? `#${batch.layerIndex}` : `${typeof layer}:${layer}`}`
}

/** Both ends of each bar in data, packed like its rectangle. A frame on its way keeps the rows of its target first. */
function barEnds(frame: ChartFrame, batch: ChartFrameBatch): Float64Array | undefined {
  const data = frame.progress === undefined ? getChartDataBatch(frame, batch)
    : frame.dataBatches?.find((item) => item.type === 'rectangle' && item.layerIndex === batch.layerIndex && (item.part ?? 0) === (batch.part ?? 0))
  return data?.geometry.type === 'rectangle' ? data.geometry.segments : undefined
}

type AreaBatch = Extract<ChartFrameBatch, { type: 'rectangle' | 'cell' }>

/** The rows of bars or cells that have no successor and can still be seen. */
function visibleLeavers(previous: ChartFrame, before: AreaBatch, next: ChartProjection, after: ChartProjectionBatch): number[] {
  const plot = previous.layout?.plot
  const active = new Set(Array.from(after.identityIndices, (index) => next.identities[index]))
  const values = before.type === 'rectangle' ? before.rectangles : before.cells
  const stride = before.type === 'rectangle' ? CHART_RECTANGLE_STRIDE : CHART_CELL_STRIDE
  const rows: number[] = []
  for (let index = 0; index < before.identityIndices.length; index += 1) {
    const id = getChartFrameDatumID(previous, before, index)
    if (id === undefined || active.has(id)) continue
    if (isVisible(values, index * stride, plot)) rows.push(index)
  }
  return rows
}

function isVisible(values: Float32Array, offset: number, plot: ChartPlotRect | undefined): boolean {
  const area = { x: values[offset]!, y: values[offset + 1]!, width: values[offset + 2]!, height: values[offset + 3]! }
  return area.width > 0 && area.height > 0 && (!plot || rectanglesIntersect(area, plot))
}

/** Adds leaving rows behind the marks of a batch, so a reversal can resume them from the geometry on screen. */
function extendMarks(previous: ChartFrame, before: AreaBatch, after: {
  readonly batch: ChartProjectionBatch
  readonly leaving: readonly number[]
  /** What the marks of the batch were painted with before. */
  readonly colors: Uint8Array | undefined
}): { readonly marks: Pick<ChartFrameBatch, 'colors' | 'identityIndices' | 'retained'>; readonly priorColors: Uint8Array | undefined } {
  const { batch, leaving } = after
  const first = batch.identityIndices.length
  const count = first + leaving.length
  const identityIndices = new Uint32Array(count).fill(DRAWN_ONLY_INDEX)
  identityIndices.set(batch.identityIndices)
  const rows = leaving.map((origin, index) => [first + index, origin] as const)
  const carried = { count, first: 0, carried: rows }
  const colors = carryColors(batch.colors, before, carried)
  return {
    marks: {
      ...(colors ? { colors } : {}),
      identityIndices,
      retained: new Map(rows.map(([row, origin]) => [row, retainMark(previous, before, origin)!])),
    },
    priorColors: carryColors(after.colors, before, carried),
  }
}
