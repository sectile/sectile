import type { ChartAggregateRepresentative } from '@sectile/chart/contract'
import { clampRect } from '@sectile/core/geometry'
import { chartMomentExtent, type ChartAxisLayout } from '@sectile/chart/layout'
import { getChartDatumInfo, type ChartDatumInfo } from '@sectile/chart/model'
import {
  CHART_ARC_STRIDE,
  CHART_CELL_STRIDE,
  CHART_POINT_STRIDE,
  CHART_RECTANGLE_STRIDE,
  getChartDataBatch,
  type ChartProjection,
  type ChartProjectionBatch,
} from '@sectile/chart/projection'
import { createChartAxisBands, type ChartHit } from '@sectile/chart/query'
import type { ChartRootProps, ChartRootSlotProps } from '@sectile/vue/chart'
import { onScopeDispose, shallowRef, watch, type InjectionKey, type Ref } from 'vue'
import type { ChartTickFormatter } from './chart-renderer'
import type { ChartEmphasisGroup, ChartEmphasisMarker } from './chart-emphasis'
import { defaultTemporalFormatting } from '../temporal/temporal-display'
import { chartDay, chartDayData, createChartFormats, type ChartFormats } from './chart-format'
import { chartMessages, type ChartMessages } from './chart.messages'
import { chartBarSpan, chartMarkStyle, chartStepInset, type ChartMarkStyles, type ChartStyles } from './chart.style'

export type ChartTooltipID = ChartProjection['identities'][number]
type AxisValue = string | number | null
export type ChartTooltipGroup = (value: NonNullable<AxisValue>) => NonNullable<AxisValue>
export type ChartTooltipSide = 'left' | 'right'
/** Tooltip descriptions; the rendering component reads them in setup and passes them in. */
export type ChartTooltipMessages = Pick<ChartMessages, 'median' | 'runningTotal'>
/** What the rendering component resolves in setup for tooltip text: its messages and the chart locale's formats. */
export interface ChartTooltipText {
  readonly messages: ChartTooltipMessages
  readonly formats: ChartFormats
}
type ChartTooltipDetails = Pick<ChartTooltipDatum, 'title' | 'value'> & { series?: string; seriesID?: ChartTooltipID }
export type ChartTooltipDetailsGetter = (id: ChartTooltipID) => ChartTooltipDetails | undefined
export const chartTooltipDetailsKey: InjectionKey<ChartTooltipDetailsGetter> = Symbol('chartTooltipDetails')

interface ChartTooltipItem {
  readonly colorIndex: number
  readonly colorMark?: ChartTooltipID | undefined
  readonly colorSeries?: ChartTooltipID | undefined
  readonly markKind?: keyof ChartMarkStyles | undefined
  readonly series: string
  readonly description: string
  readonly value: AxisValue
}

export interface ChartTooltipDatum<ID extends ChartTooltipID = ChartTooltipID> {
  readonly id: ID | null
  readonly aggregate?: ChartAggregateRepresentative | undefined
  readonly info?: ChartDatumInfo<ID>
  readonly label: string
  readonly series: string
  readonly colorIndex?: number | undefined
  readonly colorMark?: ID | undefined
  readonly colorSeries?: ID | undefined
  readonly markKind?: keyof ChartMarkStyles
  readonly x: AxisValue
  readonly y: AxisValue
  readonly value: AxisValue
  readonly title: string
  readonly description: string | null
  readonly items?: readonly ChartTooltipItem[]
}

/** A rectangle in projection coordinates. */
export interface ChartTooltipBounds {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/** What the tooltip needs to know about painting to find a mark's painted extent. */
export interface ChartTooltipPaint {
  readonly options?: ChartStyles | undefined
  /** Bars adjoin, as in a histogram. */
  readonly adjoining?: boolean
}

export interface ChartTooltipTarget {
  readonly datum: ChartTooltipDatum
  readonly anchor: { x: number; y: number }
  readonly viewport: ChartProjection['viewport']
  /** The painted extent of the described filled marks, which a tooltip beside them keeps clear. */
  readonly bounds?: ChartTooltipBounds
  /** Half the spread of a group of points around the anchor, which a tooltip beside them keeps clear. */
  readonly reach?: number
  /** The marks a shared tooltip describes. */
  readonly group?: ChartEmphasisGroup
}

interface SharedTooltipTarget extends ChartTooltipTarget {
  readonly key: string
  readonly group: ChartEmphasisGroup
}

interface SharedChartTooltip {
  readonly byID: ReadonlyMap<ChartTooltipID, SharedTooltipTarget>
  at(point: { x: number; y: number }): SharedTooltipTarget | undefined
}

const pointerRetargetInterval = 32

export function useChartTooltipHoverKey(key: Readonly<Ref<string | undefined>>, coalesce: () => boolean) {
  const presented = shallowRef(key.value)
  let timer: ReturnType<typeof setTimeout> | undefined

  function presentLatest() {
    clearTimeout(timer)
    timer = undefined
    presented.value = key.value
  }

  watch([key, coalesce], ([next, isTracking]) => {
    if (!isTracking || next === undefined || presented.value === undefined || next === presented.value) {
      presentLatest()
    } else {
      // A passing hit on an overlapping mark can reverse the panel mid-transition.
      timer ??= setTimeout(presentLatest, pointerRetargetInterval)
    }
  }, { flush: 'sync' })
  onScopeDispose(() => clearTimeout(timer))
  return presented
}

/** Places a tooltip `gap` beside a mark spanning `mark`, keeping the mark uncovered where it fits. */
export function placeChartTooltipHorizontally(
  mark: { start: number; end: number }, width: number, { start, end, gap }: { start: number; end: number; gap: number },
  preferred: ChartTooltipSide,
) {
  const left = mark.start - gap - width
  const right = mark.end + gap
  const fitsLeft = left >= start
  const fitsRight = right + width <= end
  let side = preferred
  if (fitsLeft !== fitsRight) side = fitsLeft ? 'left' : 'right'
  const position = side === 'left' ? left : right
  return { side, x: Math.max(start, Math.min(position, end - width)) }
}

export type ChartTooltipVerticalSide = 'above' | 'below'
export interface ChartTooltipPointPlacement {
  readonly x: number
  readonly y: number
  readonly side: ChartTooltipSide
  readonly vertical: ChartTooltipVerticalSide
}

/**
 * Places a tooltip diagonally off a point, on the emptier half of the plot, so it does not
 * cover the line leaving the point. Sides flip only when the point nears an edge, so the panel
 * glides along with the point rather than jumping across it.
 */
export function placeChartTooltipNearPoint(
  anchor: { x: number; y: number },
  { width, height }: { width: number; height: number },
  { left, top, right, bottom, offset }: { left: number; top: number; right: number; bottom: number; offset: number },
  preferred: { side: ChartTooltipSide; vertical: ChartTooltipVerticalSide },
): ChartTooltipPointPlacement {
  const fitsRight = anchor.x + offset + width <= right
  const fitsLeft = anchor.x - offset - width >= left
  const side = fitsRight !== fitsLeft ? (fitsRight ? 'right' : 'left') : preferred.side
  const x = side === 'right' ? anchor.x + offset : anchor.x - offset - width

  // Flip only past 40–60% of the height so a point near the middle keeps its side.
  const relative = (anchor.y - top) / Math.max(1, bottom - top)
  let vertical = preferred.vertical
  if (vertical === 'below' && relative > 0.6) vertical = 'above'
  else if (vertical === 'above' && relative < 0.4) vertical = 'below'
  const fitsBelow = anchor.y + offset + height <= bottom
  const fitsAbove = anchor.y - offset - height >= top
  if (vertical === 'below' && !fitsBelow && fitsAbove) vertical = 'above'
  else if (vertical === 'above' && !fitsAbove && fitsBelow) vertical = 'below'
  const y = vertical === 'below' ? anchor.y + offset : anchor.y - offset - height
  const placed = clampRect({ x, y, width, height }, { x: left, y: top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) })
  return { x: placed.x, y: placed.y, side, vertical }
}

export interface ChartTooltipGeometry {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/** Time constant of the tooltip's follow motion in milliseconds. */
export const chartTooltipFollowTime = 120

/**
 * Advances the presented geometry toward the target by a share of the remaining gap.
 * The speed is proportional to the distance, so a long move starts fast and every move
 * slows down as it lands.
 */
export function followChartTooltip(current: ChartTooltipGeometry, target: ChartTooltipGeometry, elapsed: number) {
  const share = 1 - Math.exp(-Math.min(64, Math.max(0, elapsed)) / chartTooltipFollowTime)
  const next = {
    x: current.x + (target.x - current.x) * share,
    y: current.y + (target.y - current.y) * share,
    width: current.width + (target.width - current.width) * share,
    height: current.height + (target.height - current.height) * share,
  }
  const settled = Math.max(Math.abs(target.x - next.x), Math.abs(target.y - next.y),
    Math.abs(target.width - next.width), Math.abs(target.height - next.height)) < 0.25
  return { geometry: settled ? target : next, settled }
}

const polylineIdentities = new WeakMap<ChartProjection, ReadonlySet<ChartTooltipID>>()

/** IDs drawn as line vertices, which pointer targeting picks by x column. */
export function chartPolylineIdentities(projection: ChartProjection): ReadonlySet<ChartTooltipID> {
  let ids = polylineIdentities.get(projection)
  if (ids) return ids
  const next = new Set<ChartTooltipID>()
  for (const batch of projection.batches) {
    if (batch.type !== 'polyline') continue
    for (const index of batch.identityIndices) {
      const id = projection.identities[index]
      if (id !== undefined) next.add(id)
    }
  }
  ids = next
  polylineIdentities.set(projection, ids)
  return ids
}

const defaultText: ChartTooltipText = { messages: chartMessages, formats: createChartFormats(defaultTemporalFormatting) }

/** The moments the marks of a projection put on one of its axes. */
function* axisMoments({ definition, projection }: Pick<ChartRootSlotProps, 'definition' | 'projection'>, { axis }: ChartAxisLayout) {
  for (const batch of projection?.batches ?? []) {
    const layer = definition?.layers[batch.layerIndex]
    if (!definition || (layer?.xAxis !== axis.id && layer?.yAxis !== axis.id)) continue
    for (const index of batch.identityIndices) {
      const id = projection?.identities[index]
      const info = id === undefined ? null : getChartDatumInfo(definition.model, id)
      const values = info?.kind === 'interval' ? [info.start, info.end] : [axis.orientation === 'x' ? info?.x : info?.y]
      for (const value of values) if (typeof value === 'number') yield value
    }
  }
}

const dayAxes = new WeakMap<ChartProjection, { formats: ChartFormats; days: Map<ChartTooltipID, boolean> }>()

/** Whether the data on a time axis is about days, read once for each projection. */
function showsDays(scope: Pick<ChartRootSlotProps, 'definition' | 'projection'>, axis: ChartAxisLayout, formats: ChartFormats) {
  const { projection } = scope
  if (!projection) return false
  let known = dayAxes.get(projection)
  if (known?.formats !== formats) dayAxes.set(projection, known = { formats, days: new Map() })
  let days = known.days.get(axis.axis.id)
  if (days === undefined) known.days.set(axis.axis.id, days = chartDayData(axisMoments(scope, axis), formats))
  return days
}

/** Writes a moment with the year and the time it takes to tell it from the others on its axis. */
function momentText(formats: ChartFormats, value: number, axis: ChartAxisLayout, isDays: () => boolean) {
  const { minimum, maximum } = chartMomentExtent(axis) ?? axis.descriptor.geometryDomain
  const time = value % 1_000 !== 0 ? 'millisecond' : value % 60_000 !== 0 ? 'second' : 'minute'
  // A single category covers no time at all, so only its data tells whether it is a day.
  if (maximum - minimum < chartDay && (maximum > minimum || !isDays())) return formats.moment({ date: false, clock: time === 'minute' ? 'second' : time }).format(value)
  const year = formats.date('year')
  return formats.moment({ year: year.format(minimum) !== year.format(maximum), date: true, clock: isDays() ? null : time }).format(value)
}

/** Writes the values of one projection. A value of the data is written whole, one read back from the drawing is rounded. */
function valueText(scope: Pick<ChartRootSlotProps, 'definition' | 'projection'>, formats: ChartFormats) {
  return (value: AxisValue, axis?: ChartAxisLayout, number: 'exact' | 'rounded' = 'exact') => {
    if (value === null) return null
    if (typeof value === 'string') return value
    if (axis && chartMomentExtent(axis)) return momentText(formats, value, axis, () => showsDays(scope, axis, formats))
    const formatted = formats.number(number).format(value)
    return axis?.axis.unit ? `${formatted} ${axis.axis.unit}` : formatted
  }
}

function axisValue(axis: ChartAxisLayout | undefined, value: number) {
  if (axis?.axis.scale !== 'categorical') return value
  const position = axis.geometryScale.normalize(value)
  return position === null ? null : axis.scale.invert(position)
}

function markAnchor(batch: ChartProjectionBatch, index: number) {
  if (batch.type === 'point' || batch.type === 'polyline') {
    const offset = index * CHART_POINT_STRIDE
    return { x: batch.positions[offset]!, y: batch.positions[offset + 1]! }
  }
  if (batch.type === 'rectangle' || batch.type === 'cell') {
    const values = batch.type === 'rectangle' ? batch.rectangles : batch.cells
    const offset = index * (batch.type === 'rectangle' ? CHART_RECTANGLE_STRIDE : CHART_CELL_STRIDE)
    return { x: values[offset]! + values[offset + 2]! / 2, y: values[offset + 1]! + values[offset + 3]! / 2 }
  }
  if (batch.type === 'polygon') {
    const { positions, triangles } = batch
    const first = triangles[index * 3]! * CHART_POINT_STRIDE
    const second = triangles[index * 3 + 1]! * CHART_POINT_STRIDE
    const third = triangles[index * 3 + 2]! * CHART_POINT_STRIDE
    return {
      x: (positions[first]! + positions[second]! + positions[third]!) / 3,
      y: (positions[first + 1]! + positions[second + 1]! + positions[third + 1]!) / 3,
    }
  }
  const { arcs } = batch
  const offset = index * CHART_ARC_STRIDE
  const radius = (arcs[offset + 2]! + arcs[offset + 3]!) / 2
  const angle = (arcs[offset + 4]! + arcs[offset + 5]!) / 2
  return { x: arcs[offset]! + Math.cos(angle) * radius, y: arcs[offset + 1]! + Math.sin(angle) * radius }
}

function tooltipLayer(
  scope: Pick<ChartRootSlotProps, 'definition' | 'projection'>,
  batch: ChartProjectionBatch,
  paint?: ChartTooltipPaint,
) {
  const { definition, projection } = scope
  const layer = definition?.layers[batch.layerIndex]
  const data = projection && getChartDataBatch(projection, batch)
  const geometry = data?.geometry
  const xAxis = projection?.layout?.axes.find(axis => axis.axis.id === (layer?.xAxis ?? data?.xAxisID))
  const yAxis = projection?.layout?.axes.find(axis => axis.axis.id === (layer?.yAxis ?? data?.yAxisID))
  const horizontalBar = batch.type === 'rectangle' && (batch.hit ? batch.hit === 'category-y' : yAxis?.axis.scale === 'categorical')
  const valueAxis = horizontalBar ? xAxis : yAxis
  const series = layer?.label || (valueAxis?.axis.scale !== 'categorical' ? valueAxis?.axis.label : undefined) || ''
  const seriesID = layer?.id ?? projection?.layerRevisions?.[batch.layerIndex]?.layerID
  const markKind: keyof ChartMarkStyles = batch.type === 'point' ? 'point'
    : batch.type === 'polyline' ? 'line'
    : batch.type === 'arc' ? 'slice'
    : batch.type === 'cell' ? 'cell'
    : batch.type === 'polygon' ? (layer?.kind === 'band' ? 'area' : 'link')
    : layer?.kind === 'interval' ? 'interval'
    : layer?.kind === 'box' ? 'box'
    : layer?.kind === 'bar' || layer?.kind === 'waterfall' || batch.hit !== 'exact' ? 'bar' : 'node'
  const categoryScale = (horizontalBar ? yAxis : xAxis)?.geometryScale
  return {
    scope, geometry, xAxis, yAxis, horizontalBar, series, seriesID, markKind, model: definition?.model,
    layerKind: layer?.kind, stacked: typeof layer?.barPlacement === 'object', paint, barSlot: layer?.barSlot,
    // The chart has already placed the bodies of these bars, so their rectangles are what is painted.
    placed: layer?.barBodies !== undefined,
    categoryAscending: !categoryScale || (categoryScale.normalize(1) ?? 0) >= (categoryScale.normalize(0) ?? 0),
  }
}

function tooltipMark(
  projection: ChartProjection,
  batch: ChartProjectionBatch,
  layer: ReturnType<typeof tooltipLayer>,
  { messages, formats }: ChartTooltipText,
  index: number,
  id: ChartTooltipID | null,
  label: string,
  aggregate?: ChartAggregateRepresentative,
  details?: ChartTooltipDetails,
  formatTick?: ChartTickFormatter,
): ChartTooltipTarget | undefined {
  const { scope, geometry, xAxis, yAxis, horizontalBar, series, seriesID, markKind, model } = layer
  const write = valueText(scope, formats)
  const anchor = markAnchor(batch, index)
  const plot = projection.layout?.plot
  if (plot && (anchor.x < plot.x - 0.5 || anchor.x > plot.x + plot.width + 0.5
    || anchor.y < plot.y - 0.5 || anchor.y > plot.y + plot.height + 0.5)) return

  let x: AxisValue = null
  let y: AxisValue = null
  let value: AxisValue = null
  let description: string | null = null
  const info = model && id !== null ? getChartDatumInfo(model, id) ?? undefined : undefined
  if (details) {
    value = details.value
  } else if (batch.type === 'arc') {
    const offset = index * CHART_ARC_STRIDE
    value = Math.max(0, Math.min(1, (batch.arcs[offset + 5]! - batch.arcs[offset + 4]!) / (2 * Math.PI)))
    description = formats.number('percent').format(value)
  } else if (info) {
    x = info.x ?? null
    y = info.y ?? null
    value = info.delta ?? info.value ?? null
    if (info.kind === 'interval' && info.start !== undefined && info.end !== undefined) {
      description = `${write(info.start, xAxis)} – ${write(info.end, xAxis)}`
    } else if (info.lower !== undefined && info.upper !== undefined) {
      description = `${write(info.lower, yAxis)} – ${write(info.upper, yAxis)}`
    } else if (info.summary) {
      description = messages.median(String(write(info.summary[2], yAxis)))
    } else if (info.balance !== undefined) {
      const balance = write(info.balance, yAxis)
      if (info.role === 'change' && info.delta !== undefined) {
        const unit = yAxis?.axis.unit
        const change = `${formats.number('signed').format(info.delta)}${unit ? ` ${unit}` : ''}`
        description = messages.runningTotal(change, String(balance))
      } else {
        value = info.balance
        description = balance
      }
    }
  } else if (geometry?.type === 'point' || geometry?.type === 'polyline') {
    x = axisValue(xAxis, geometry.positions[index * CHART_POINT_STRIDE]!)
    y = axisValue(yAxis, geometry.positions[index * CHART_POINT_STRIDE + 1]!)
  } else if (geometry?.type === 'rectangle') {
    const offset = index * CHART_RECTANGLE_STRIDE
    const [x1, y1, x2, y2] = geometry.segments.subarray(offset, offset + CHART_RECTANGLE_STRIDE)
    x = axisValue(xAxis, xAxis?.axis.scale === 'categorical' ? (x1! + x2!) / 2 : x2!)
    y = axisValue(yAxis, yAxis?.axis.scale === 'categorical' ? (y1! + y2!) / 2 : y2!)
  } else if (batch.type === 'cell') {
    x = xAxis?.scale.invert(anchor.x) ?? null
    y = yAxis?.scale.invert(anchor.y) ?? null
    value = batch.cells[index * CHART_CELL_STRIDE + 4]!
  }

  const number = info || details ? 'exact' : 'rounded'
  // The text of a tick names a category, while a moment is written whole.
  const named = (at: AxisValue, axis: ChartAxisLayout | undefined) => at !== null && axis?.axis.scale === 'categorical' && axis.axis.categories === undefined
    ? formatTick?.(at, axis.axis) || write(at, axis) : write(at, axis, number)
  const xLabel = named(x, xAxis)
  const yLabel = named(y, yAxis)
  const title = details?.title ?? (info?.kind === 'interval' ? yLabel ?? label : batch.type === 'cell'
    ? [xLabel, yLabel].filter(Boolean).join(', ') || label
    : (horizontalBar ? yLabel : xLabel) ?? label)
  description ??= batch.type === 'cell' ? write(value, undefined, number)
    : write(value, horizontalBar ? xAxis : yAxis, number) ?? (horizontalBar ? xLabel : yLabel)
  const datum: ChartTooltipDatum = {
    id, label, series: details?.series ?? series, x, y, title, description,
    colorIndex: (details?.series || series) && info?.kind !== 'waterfall' && batch.type !== 'cell' ? batch.layerIndex : undefined,
    colorMark: batch.type === 'point' || batch.type === 'rectangle' || batch.type === 'polyline' ? id ?? undefined : undefined,
    colorSeries: details?.seriesID ?? seriesID, markKind,
    value: value ?? (horizontalBar ? x : y),
    aggregate, ...(info && { info }),
  }
  const bounds = markBounds(batch, index, layer)
  return { datum, anchor, viewport: projection.viewport, ...(bounds ? { bounds } : {}) }
}

function clampToPlot(value: number, top: number, height: number) {
  return Math.max(top, Math.min(top + height, value))
}

/** The extent the renderer paints for a filled mark, inside the slot its projection reserves. */
function markBounds(
  batch: ChartProjectionBatch, index: number,
  { horizontalBar, markKind, seriesID, layerKind, stacked, paint, barSlot, placed, categoryAscending }: ReturnType<typeof tooltipLayer>,
): ChartTooltipBounds | undefined {
  if (batch.type === 'cell') {
    const offset = index * CHART_CELL_STRIDE
    const { cells } = batch
    return { x: cells[offset]!, y: cells[offset + 1]!, width: cells[offset + 2]!, height: cells[offset + 3]! }
  }
  if (batch.type !== 'rectangle') return
  const offset = index * CHART_RECTANGLE_STRIDE
  const { rectangles } = batch
  const width = rectangles[offset + 2]!
  const height = rectangles[offset + 3]!
  const x = rectangles[offset]!
  const y = rectangles[offset + 1]!
  if (layerKind === 'waterfall') {
    const inset = chartStepInset(width, chartMarkStyle(paint?.options, 'bar', seriesID), 'waterfall')
    return { x: x + inset, y, width: Math.max(0, width - inset * 2), height }
  }
  if (markKind === 'interval') {
    const inset = chartStepInset(height, chartMarkStyle(paint?.options, 'interval', seriesID), 'interval')
    return { x, y: y + inset, width, height: Math.max(0, height - inset * 2) }
  }
  if (markKind !== 'bar' || placed) return { x, y, width, height }
  const style = stacked ? paint?.options?.bar : chartMarkStyle(paint?.options, 'bar', seriesID)
  const [start, thickness] = chartBarSpan(horizontalBar ? y : x, horizontalBar ? height : width, style,
    { adjoining: paint?.adjoining === true, slot: barSlot, ascending: categoryAscending })
  return horizontalBar
    ? { x, y: start, width, height: Math.max(0, thickness) }
    : { x: start, y, width: Math.max(0, thickness), height }
}

function unionBounds(first: ChartTooltipBounds | undefined, second: ChartTooltipBounds) {
  if (!first) return second
  const x = Math.min(first.x, second.x)
  const y = Math.min(first.y, second.y)
  return { x, y, width: Math.max(first.x + first.width, second.x + second.width) - x,
    height: Math.max(first.y + first.height, second.y + second.height) - y }
}

export function resolveChartTooltip(
  scope: ChartRootSlotProps,
  candidate: ChartTooltipID | ChartHit,
  getLabel?: NonNullable<ChartRootProps['dom']>['getAccessibleDatumLabel'],
  getDetails?: ChartTooltipDetailsGetter,
  formatTick?: ChartTickFormatter,
  text: ChartTooltipText = defaultText,
  paint?: ChartTooltipPaint,
): ChartTooltipTarget | undefined {
  const { controller, projection } = scope
  if (!projection) return
  const hitBatch = typeof candidate === 'object' ? projection.batches[candidate.batchIndex] : undefined
  // A line hit names a segment rather than a vertex, and a part such as a box whisker
  // describes the same datum as its body, so both resolve through the datum's own mark.
  const hit = typeof candidate === 'object' && (candidate.kind === 'aggregate'
    || (hitBatch?.type !== 'polyline' && hitBatch?.part === undefined)) ? candidate : undefined
  const id = typeof candidate === 'object' ? candidate.id ?? null : candidate
  const identityIndex = id === null ? -1 : (hit?.identityIndex ?? controller?.getModel().indexOf(id) ?? projection.identities.indexOf(id))
  if (id !== null && identityIndex < 0) return
  const batches = hit ? [projection.batches[hit.batchIndex]] : projection.batches
  for (const batch of batches) {
    if (!batch) continue
    let index = hit?.primitiveIndex ?? batch.identityIndices.indexOf(identityIndex)
    if (index < 0 && batch.type === 'polygon') index = batch.otherIdentityIndices?.indexOf(identityIndex) ?? -1
    if (index < 0) continue
    const layer = tooltipLayer(scope, batch, paint)
    const label = id === null ? layer.series : (getLabel?.(id, identityIndex) ?? String(id))
    return tooltipMark(projection, batch, layer, text, index, id, label,
      hit?.kind === 'aggregate' ? hit.representative : undefined, id === null ? undefined : getDetails?.(id), formatTick)
  }
  return undefined
}

export function createSharedChartTooltip(
  scope: Pick<ChartRootSlotProps, 'definition' | 'projection'>,
  groupValue?: ChartTooltipGroup,
  text: ChartTooltipText = defaultText,
  paint?: ChartTooltipPaint,
): SharedChartTooltip | undefined {
  const { projection } = scope
  const plot = projection?.layout?.plot
  if (!projection || !plot) return

  // A candle's wick is a part of the candle body, which describes the same datum.
  // A band joins neighboring observations, and each triangle knows the x of both.
  const layers = projection.batches
    .filter(batch => batch.type === 'rectangle' || batch.type === 'point' || (batch.type === 'polyline' && batch.part === undefined)
      || (batch.type === 'polygon' && batch.knotX !== undefined && batch.otherIdentityIndices !== undefined))
    .map(batch => ({ batch, layer: tooltipLayer(scope, batch, paint) }))
  const firstLayer = layers[0]?.layer
  const horizontal = firstLayer?.horizontalBar === true
  const groupAxis = horizontal ? firstLayer?.yAxis : firstLayer?.xAxis
  if (!groupAxis) return

  const groups = new Map<NonNullable<AxisValue>, {
    first: ChartTooltipTarget
    minimum: number
    maximum: number
    bounds: ChartTooltipBounds | undefined
    ids: Set<ChartTooltipID>
    guide: boolean
    markers: ChartEmphasisMarker[]
    items: Map<number, ChartTooltipItem>
  }>()
  function add(batch: ChartProjectionBatch, mark: ChartTooltipTarget | undefined, id: ChartTooltipID, markers?: readonly ChartEmphasisMarker[]) {
    if (!mark || mark.datum.description === null) return
    const value = horizontal ? mark.datum.y : mark.datum.x
    if (value === null) return

    const key = groupValue?.(value) ?? value
    const position = horizontal ? mark.anchor.y : mark.anchor.x
    let group = groups.get(key)
    if (!group) {
      group = { first: mark, minimum: position, maximum: position, bounds: undefined, ids: new Set(), guide: false, markers: [], items: new Map() }
      groups.set(key, group)
    }
    group.minimum = Math.min(group.minimum, position)
    group.maximum = Math.max(group.maximum, position)
    if (mark.bounds) group.bounds = unionBounds(group.bounds, mark.bounds)
    group.ids.add(id)
    // Bars and candles stand out on their own; a column of line vertices or band bounds needs a guide.
    if (batch.type !== 'rectangle') group.guide = true
    if (markers) group.markers.push(...markers)
    if (!group.items.has(batch.layerIndex)) {
      group.items.set(batch.layerIndex, {
        colorIndex: batch.layerIndex,
        colorMark: mark.datum.colorMark,
        colorSeries: mark.datum.colorSeries,
        markKind: mark.datum.markKind,
        series: mark.datum.series,
        value: mark.datum.value,
        description: mark.datum.description,
      })
    }
  }
  for (const { batch, layer } of layers) {
    const axis = horizontal ? layer.yAxis : layer.xAxis
    if (axis?.axis.id !== groupAxis.axis.id) continue
    if (batch.type === 'polygon') {
      addBandBounds(batch, layer)
      continue
    }
    for (const [index, identityIndex] of batch.identityIndices.entries()) {
      const id = projection.identities[identityIndex]
      if (id !== undefined) add(batch, tooltipMark(projection, batch, layer, text, index, id, String(id)), id)
    }
  }

  /** Each observation of a band sits at its knot, with markers at its lower and upper bounds. */
  function addBandBounds(batch: Extract<ChartProjectionBatch, { type: 'polygon' }>, layer: ReturnType<typeof tooltipLayer>) {
    const { knotX, otherIdentityIndices } = batch
    const yAxis = layer.yAxis
    if (!projection || !plot || !knotX || !otherIdentityIndices || !layer.model || !yAxis) return
    const seen = new Set<number>()
    for (let triangle = 0; triangle < batch.identityIndices.length; triangle++) {
      for (const side of [0, 1] as const) {
        const identityIndex = (side === 0 ? batch.identityIndices : otherIdentityIndices)[triangle]!
        if (seen.has(identityIndex)) continue
        seen.add(identityIndex)
        const id = projection.identities[identityIndex]
        const info = id === undefined ? undefined : getChartDatumInfo(layer.model, id)
        if (id === undefined || info?.lower === undefined || info.upper === undefined) continue
        const x = knotX[triangle * 2 + side]!
        const lower = yAxis.geometryScale.normalize(info.lower)
        const upper = yAxis.geometryScale.normalize(info.upper)
        if (lower === null || upper === null || x < plot.x - 0.5 || x > plot.x + plot.width + 0.5) continue
        const mark = tooltipMark(projection, batch, layer, text, triangle, id, String(id))
        add(batch, mark && { ...mark, anchor: { x, y: (lower + upper) / 2 } }, id, [
          { x, y: clampToPlot(upper, plot.y, plot.height), layerIndex: batch.layerIndex },
          { x, y: clampToPlot(lower, plot.y, plot.height), layerIndex: batch.layerIndex },
        ])
      }
    }
  }

  const byID = new Map<ChartTooltipID, SharedTooltipTarget>()
  const start = horizontal ? plot.y : plot.x
  const axisBands = createChartAxisBands(function* () {
    for (const [key, { minimum, maximum }] of groups) {
      yield { key, position: minimum }
      yield { key, position: maximum }
    }
  }(), { start, end: start + (horizontal ? plot.height : plot.width) })
  const targets = new Map<NonNullable<AxisValue>, SharedTooltipTarget>()
  const write = valueText(scope, text.formats)
  // Hours an author gathers into days are titled as the days they are gathered into.
  let days: boolean | undefined
  const groupsAreDays = () => days ??= chartDayData([...groups.keys()].filter(key => typeof key === 'number'), text.formats)
  for (const { key: value, position } of axisBands.bands) {
    const group = groups.get(value)!
    const reach = group.bounds || horizontal ? 0 : (group.maximum - group.minimum) / 2
    const target: SharedTooltipTarget = {
      viewport: group.first.viewport,
      key: `group:${typeof value}:${value}`,
      anchor: horizontal ? { x: group.first.anchor.x, y: position } : { x: position, y: group.first.anchor.y },
      ...(group.bounds ? { bounds: group.bounds } : {}),
      ...(reach > 0 ? { reach } : {}),
      group: { ids: group.ids, position, horizontal, guide: group.guide, ...(group.markers.length ? { markers: group.markers } : {}) },
      datum: {
        ...group.first.datum,
        title: (typeof value === 'number' && chartMomentExtent(groupAxis)
          ? momentText(text.formats, value, groupAxis, groupsAreDays) : write(value, groupAxis)) ?? String(value),
        items: [...group.items.values()].sort((a, b) => a.colorIndex - b.colorIndex),
      },
    }
    for (const id of group.ids) byID.set(id, target)
    targets.set(value, target)
  }

  return {
    byID,
    at(point: { x: number; y: number }) {
      if (point.x < plot.x || point.x > plot.x + plot.width || point.y < plot.y || point.y > plot.y + plot.height) return
      const band = axisBands.at(horizontal ? point.y : point.x)
      return band && targets.get(band.key)
    },
  }
}
