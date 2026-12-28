import type { ChartCategoricalDomain } from '../../scale.js'
import type { ChartAxisLayout, ChartPlotRect, ResolvedChartAxis } from '../layout/layout.contracts.js'
import { chartTickPrecision } from '../layout/plot.js'
import type { ChartProjection } from '../projection/project.js'
import type { ChartFrameAxisLayout } from './chart-frame.js'
import { mix } from './easing.js'

export type AxisTween = (progress: number) => ChartFrameAxisLayout

type ChartCategory = ChartCategoricalDomain['values'][number]
type AxesOwner = Pick<ChartProjection, 'layout'>

export function sameChartAxis(before: ResolvedChartAxis, axis: ResolvedChartAxis): boolean {
  if (before.id !== axis.id || before.orientation !== axis.orientation
    || before.side !== axis.side || before.scale !== axis.scale || before.categories !== axis.categories || before.ticks !== axis.ticks) return false
  const oldDomain = before.domain
  const domain = axis.domain
  if (oldDomain === domain) return true
  if (oldDomain.kind === 'categorical' && domain.kind === 'categorical') return sameValues(oldDomain.values, domain.values)
  return oldDomain.kind !== 'categorical' && domain.kind !== 'categorical' && oldDomain.kind === domain.kind
    && oldDomain.minimum === domain.minimum && oldDomain.maximum === domain.maximum
}

export function sameChartAxes(previous: AxesOwner, next: AxesOwner): boolean {
  if (previous.layout === next.layout) return true
  const old = previous.layout?.axes ?? []
  const current = next.layout?.axes ?? []
  return old.length === current.length && current.every(({ axis }, index) => sameChartAxis(old[index]!.axis, axis))
}

/** Whether an axis has other categories than before, or the same ones in another order. */
export function categoriesChanged(previous: AxesOwner, next: AxesOwner): boolean {
  const old = previous.layout?.axes
  return next.layout?.axes.some(({ axis }) => {
    const before = old?.find((item) => item.axis.id === axis.id)?.axis.domain
    return before?.kind === 'categorical' && axis.domain.kind === 'categorical' && !sameValues(before.values, axis.domain.values)
  }) ?? false
}

function sameValues(first: readonly unknown[], second: readonly unknown[]): boolean {
  return first.length === second.length && second.every((value, index) => value === first[index])
}

/** How far a time window of unchanged length has moved, while the old and the new window still share a part. */
export function timeWindowShift(previous: Pick<ChartAxisLayout, 'axis' | 'descriptor'>, next: ChartAxisLayout): number | undefined {
  if (previous.axis.scale !== 'temporal' || next.axis.scale !== 'temporal') return undefined
  const from = previous.descriptor.geometryDomain
  const to = next.descriptor.geometryDomain
  const shift = to.minimum - from.minimum
  return shift === to.maximum - from.maximum && Math.abs(shift) < from.maximum - from.minimum ? shift : undefined
}

/**
 * How far a window of categories slides when it drops its first ones and takes as many new ones at its end.
 * `carryScroll` adds what an interrupted slide had left to go.
 */
export function categoryTravel(previous?: ChartFrameAxisLayout, next?: ChartAxisLayout, carryScroll = false): number {
  if (!previous || !next) return 0
  const from = previous.axis.domain
  const to = next.axis.domain
  if (from.kind !== 'categorical' || to.kind !== 'categorical' || from.values.length !== to.values.length) return 0

  const first = to.values[0]
  if (first === undefined) return 0
  const offset = from.values.indexOf(first)
  if (offset < (carryScroll ? 0 : 1) || !from.values.slice(offset).every((value, index) => value === to.values[index])) return 0

  const kept = new Set<unknown>(carryScroll ? to.values : [])
  const anchor = carryScroll ? previous.ticks.find((tick) => (tick.opacity ?? 1) === 1 && kept.has(tick.value)) : undefined
  const remaining = anchor ? anchor.position - (previous.scale.normalize(anchor.value) ?? anchor.position) : 0
  return (previous.scale.normalize(first) ?? 0) - (next.scale.normalize(first) ?? 0) + remaining
}

/** The axis whose window rolls on, by categories or by time. */
export function rollingAxis(previous: AxesOwner, next: AxesOwner): ResolvedChartAxis | undefined {
  return next.layout?.axes.find((after) => {
    const before = previous.layout?.axes.find(({ axis }) => axis.id === after.axis.id)
    return before && (categoryTravel(before, after) || (after.axis.orientation === 'x' && timeWindowShift(before, after)))
  })?.axis
}

/** Where a place on an axis lies in another picture of the same axis. */
export interface AxisMap {
  at(position: number): number
  /** The start and the size of what spans a part of the axis. What fills the slots of categories is as wide as they are. */
  span(start: number, size: number, fills?: boolean): readonly [start: number, size: number]
}

/** Both axes of a layer. */
export interface AxisMaps { readonly x: AxisMap; readonly y: AxisMap }

export const stillAxis: AxisMap = { at: (position) => position, span: (start, size) => [start, size] }

/** How a continuous axis on screen differs from its scale, which is that of the target while the axis is on its way. */
function screenOffset(axis: ChartFrameAxisLayout): { readonly factor: number; readonly shift: number } {
  const still = { factor: 1, shift: 0 }
  if (axis.precision === undefined) return still
  const first = axis.ticks[0]
  const last = axis.ticks[axis.ticks.length - 1]
  const from = first && axis.scale.normalize(first.value)
  const to = last && axis.scale.normalize(last.value)
  if (first === undefined || last === undefined || from == null || to == null) return still
  const factor = from === to ? 1 : (last.position - first.position) / (to - from)
  return { factor, shift: first.position - from * factor }
}

function categoriesOf({ axis }: ChartFrameAxisLayout): readonly ChartCategory[] {
  return axis.domain.kind === 'categorical' ? axis.domain.values : []
}

function slotOf(axis: ChartFrameAxisLayout): number {
  const { start, end } = axis.descriptor.range
  return axis.slot ?? (end - start) / Math.max(1, categoriesOf(axis).length)
}

/**
 * Where categories belong on an axis that knows the places of some of them. The others stand between the nearest known
 * ones, or beyond the outermost of them by the slots of the axis.
 */
function placeCategories(
  categories: readonly ChartCategory[], axis: ChartFrameAxisLayout, known: ReadonlyMap<unknown, number>,
): ReadonlyMap<ChartCategory, number> {
  const places = new Map<ChartCategory, number>()
  const slot = slotOf(axis)
  let last = -1
  let lastPlace = 0
  for (let index = 0; index < categories.length; index += 1) {
    const place = known.get(categories[index]!)
    if (place === undefined) continue
    for (let between = last + 1; between < index; between += 1) {
      places.set(categories[between]!, last < 0 ? place - (index - between) * slot
        : lastPlace + (place - lastPlace) * (between - last) / (index - last))
    }
    places.set(categories[index]!, place)
    last = index
    lastPlace = place
  }
  if (last >= 0) for (let index = last + 1; index < categories.length; index += 1) places.set(categories[index]!, lastPlace + (index - last) * slot)
  return places
}

/** Where an axis shows its categories. While it is on its way, only its ticks tell. */
function shownCategories(axis: ChartFrameAxisLayout): ReadonlyMap<ChartCategory, number> {
  const categories = categoriesOf(axis)
  if (axis.precision !== undefined) {
    const places = placeCategories(categories, axis, new Map(axis.ticks.map((tick) => [tick.value, tick.position])))
    if (places.size > 0) return places
  }
  return new Map(categories.map((category) => [category, axis.scale.normalize(category) ?? 0]))
}

/** Moves what stands at a category as far as that category goes, and what stands between two of them in between. */
function mapCategories(from: ChartFrameAxisLayout, to: ChartFrameAxisLayout): AxisMap {
  let steps: readonly { readonly place: number; readonly travel: number }[] | undefined
  const at = (position: number): number => {
    if (steps === undefined) {
      const there = placeCategories(categoriesOf(from), to, shownCategories(to))
      steps = [...shownCategories(from)].map(([category, place]) => ({ place, travel: (there.get(category) ?? place) - place }))
        .sort((first, second) => first.place - second.place)
    }
    let low = 0
    let high = steps.length
    while (low < high) {
      const middle = (low + high) >>> 1
      if (steps[middle]!.place < position) low = middle + 1
      else high = middle
    }
    const before = steps[low - 1]
    const after = steps[low]
    if (before === undefined || after === undefined) return position + ((before ?? after)?.travel ?? 0)
    return position + mix(before.travel, after.travel, (position - before.place) / (after.place - before.place))
  }
  return {
    at,
    span(start, size, fills = false) {
      const there = fills ? size * slotOf(to) / slotOf(from) : size
      return [at(start + size / 2) - there / 2, there]
    },
  }
}

/** Carries what joins or leaves along with its axis. */
export function mapAxis(from: ChartFrameAxisLayout | undefined, to: ChartFrameAxisLayout | undefined): AxisMap {
  if (!from || !to || from.axis.scale !== to.axis.scale || from.axis.orientation !== to.axis.orientation) return stillAxis
  if (from.axis.scale === 'categorical') return mapCategories(from, to)
  const before = screenOffset(from)
  const after = screenOffset(to)
  // Both scales place values, or their logarithms, on a straight line, so two places decide all others.
  const { start, end } = from.descriptor.range
  const place = (position: number): number => {
    const value = from.geometryScale.invert((position - before.shift) / before.factor)
    return value == null ? Number.NaN : (to.geometryScale.normalize(value) ?? Number.NaN) * after.factor + after.shift
  }
  const first = place(start)
  const slope = (place(end) - first) / (end - start)
  if (!Number.isFinite(first) || !Number.isFinite(slope)
    || (Math.abs(first - start) < 1e-6 && Math.abs(slope - 1) < 1e-9)) return stillAxis
  const at = (position: number): number => first + (position - start) * slope
  return { at, span: (position, size) => [at(position), size * slope] }
}

export function tweenAxis(previous: ChartFrameAxisLayout, next: ChartAxisLayout, plot: ChartPlotRect): AxisTween {
  const categorical = previous.axis.scale === 'categorical' && next.axis.scale === 'categorical'
  const join = categorical ? mapAxis(next, previous) : undefined
  const leave = categorical ? mapAxis(previous, next) : undefined
  const { factor, shift } = previous.axis.scale === 'categorical' ? { factor: 1, shift: 0 } : screenOffset(previous)
  const previousByValue = new Map(previous.ticks.map((tick) => [tick.value, tick]))
  const nextValues = new Set(next.ticks.map((tick) => tick.value))
  const entering = next.ticks.map((tick) => {
    const before = previousByValue.get(tick.value)
    return {
      value: tick.value,
      from: before?.position ?? join?.at(tick.position)
        ?? (previous.scale.normalize(tick.value) ?? tick.position) * factor + shift,
      to: tick.position,
      opacityFrom: before ? (before.opacity ?? 1) : 0,
      opacityTo: 1,
    }
  })
  const start = next.axis.orientation === 'x' ? plot.x : plot.y
  const end = start + (next.axis.orientation === 'x' ? plot.width : plot.height)
  const exiting = previous.ticks.filter((tick) => !nextValues.has(tick.value) && tick.opacity !== 0
    && tick.position >= start - 0.5 && tick.position <= end + 0.5)
    .map((tick) => ({
      value: tick.value,
      from: tick.position,
      to: leave?.at(tick.position) ?? next.scale.normalize(tick.value) ?? tick.position,
      opacityFrom: tick.opacity ?? 1,
      opacityTo: 0,
    }))
  const moves = [...entering, ...exiting]
  const precision = chartTickPrecision(next, next.ticks)
  const slots = categorical ? [slotOf(previous), slotOf(next)] as const : undefined

  return (progress) => ({
    ...next,
    precision,
    ...(slots ? { slot: mix(slots[0], slots[1], progress) } : {}),
    ticks: moves.map((tick) => ({
      value: tick.value,
      position: mix(tick.from, tick.to, progress),
      opacity: mix(tick.opacityFrom, tick.opacityTo, progress),
      ...(tick.opacityTo ? {} : { leaving: true as const }),
    })).sort((first, second) => first.position - second.position),
  })
}
