import type { ChartBarBody } from '@sectile/chart/contract'
import type { ComputedRef, CSSProperties, InjectionKey } from 'vue'
import type { ChartID } from './chart-data'
import type { ChartMarkNames } from './chart-mark-names'

interface FillStyle {
  readonly fill?: string
  readonly opacity?: number
}

interface OutlineStyle extends FillStyle {
  readonly stroke?: string
  readonly strokeWidth?: number
}

export interface ChartRectangleStyle extends OutlineStyle {
  readonly cornerRadius?: number
}

export interface ChartBarStyle extends ChartRectangleStyle {
  /** Fraction of the available slot, from 0 to 1. Stacked bars use the chart-level width for the whole stack. */
  readonly widthRatio?: number
  /** Maximum thickness in CSS pixels. */
  readonly maxWidth?: number
}

export interface ChartLineStyle {
  readonly stroke?: string
  readonly width?: number
  readonly dash?: readonly number[]
  readonly cap?: CanvasLineCap
  readonly join?: CanvasLineJoin
  readonly opacity?: number
}

export interface ChartPointStyle extends OutlineStyle {
  readonly visible?: boolean
  /** Default radius in CSS pixels for points without a data-driven radius. */
  readonly radius?: number
  /** An SVG path in local coordinates from −1 to 1, scaled by the point radius. */
  readonly shape?: 'circle' | 'square' | 'diamond' | 'triangle' | { readonly path: string }
}

export interface ChartMarkStyles {
  readonly bar?: ChartBarStyle
  readonly line?: ChartLineStyle
  readonly point?: ChartPointStyle
  readonly area?: FillStyle
  readonly cell?: ChartRectangleStyle & { readonly padding?: number }
  readonly slice?: OutlineStyle
  readonly box?: ChartRectangleStyle
  readonly interval?: ChartBarStyle
  readonly tile?: ChartRectangleStyle
  readonly node?: ChartRectangleStyle
  readonly link?: FillStyle
  readonly candle?: ChartBarStyle & { readonly wickStroke?: string; readonly wickWidth?: number }
}

type MarkStyleKind = keyof ChartMarkStyles
type ChartTextStyle = { readonly color?: string; readonly fontSize?: number }
type ChartDatumStyles<Kind extends MarkStyleKind> = Pick<ChartMarkStyles, Exclude<Kind, 'line' | 'area'>>

export type ChartStyles<Kind extends MarkStyleKind = MarkStyleKind, SeriesID extends ChartID = ChartID> = Pick<ChartMarkStyles, Kind> & {
  readonly palette?: readonly string[]
  /** Styles for a series field or declared layer ID. */
  readonly bySeries?: ReadonlyMap<SeriesID, Pick<ChartMarkStyles, Kind>>
  /** Styles for a row ID in a data-first chart or a datum ID in a composed chart. */
  readonly byID?: ReadonlyMap<ChartID, ChartDatumStyles<Kind>>
  readonly axis?: ChartTextStyle
  readonly grid?: ChartLineStyle
  readonly legend?: ChartTextStyle & { readonly swatchRadius?: number }
  readonly tooltip?: ChartTextStyle & { readonly background?: string; readonly borderColor?: string; readonly cornerRadius?: number }
  readonly rise?: string
  readonly fall?: string
  readonly total?: string
  readonly scale?: Readonly<{ low?: string; mid?: string; high?: string }>
}

const markKinds = ['bar', 'line', 'point', 'area', 'cell', 'slice', 'box', 'interval', 'tile', 'node', 'link', 'candle'] as const
export const chartSeriesCount = 6

export function chartSeriesColor(index: number, count = chartSeriesCount) {
  return `--opus-chart-series-${index % count + 1}` as const
}

/**
 * Updates `slots` so colors follow rows instead of their positions: a row keeps its palette slot
 * while it stays, a row that left releases its slot, and a new row takes the lowest free slot.
 */
export function retainChartColorSlots(slots: Map<ChartID, number>, ids: Iterable<ChartID>) {
  const present = new Set(ids)
  for (const id of slots.keys()) if (!present.has(id)) slots.delete(id)
  const used = new Set(slots.values())
  let free = 0
  for (const id of present) {
    if (slots.has(id)) continue
    while (used.has(free)) free++
    slots.set(id, free)
    used.add(free)
  }
  return slots
}

export function chartStylePresentation(options?: ChartStyles) {
  const palette = options?.palette
  const count = palette?.length || chartSeriesCount
  const style: CSSProperties = {}
  const colorVariables = new Map<string, `--${string}`>()
  const datumKinds = new Set<MarkStyleKind>()
  palette?.forEach((color, index) => { style[chartSeriesColor(index, count)] = color })
  for (const role of ['rise', 'fall', 'total'] as const) {
    const color = options?.[role]
    if (color) style[`--opus-chart-${role}`] = color
  }
  for (const stop of ['low', 'mid', 'high'] as const) {
    const color = options?.scale?.[stop]
    if (color) style[`--opus-chart-heatmap-${stop}`] = color
  }
  function registerColor(color: string | undefined) {
    if (!color || colorVariables.has(color)) return
    const variable = `--opus-chart-ink-${colorVariables.size}` as const
    style[variable] = color
    colorVariables.set(color, variable)
  }
  function registerMarks(marks: ChartMarkStyles, datum = false) {
    for (const kind of markKinds) {
      const mark = marks[kind]
      if (!mark) continue
      if (datum) datumKinds.add(kind)
      if ('fill' in mark) registerColor(mark.fill)
      if ('stroke' in mark) registerColor(mark.stroke)
    }
    registerColor(marks.candle?.wickStroke)
  }
  if (options) registerMarks(options)
  options?.bySeries?.forEach(marks => registerMarks(marks))
  options?.byID?.forEach(marks => registerMarks(marks, true))
  if (options?.axis?.color) style['--opus-chart-label'] = options.axis.color
  const axisSize = pixels(options?.axis?.fontSize)
  if (axisSize) style['--opus-chart-tick-size'] = axisSize
  registerColor(options?.grid?.stroke)
  const legend = options?.legend
  const tooltip = options?.tooltip
  return {
    count, style, options, colorVariables, datumKinds, customPalette: !!palette?.length,
    legend: { color: legend?.color, fontSize: pixels(legend?.fontSize) },
    legendSwatch: { borderRadius: pixels(legend?.swatchRadius) },
    tooltip: {
      '--opus-chart-tooltip-color': tooltip?.color,
      '--opus-chart-tooltip-font-size': pixels(tooltip?.fontSize),
      '--opus-chart-tooltip-background': tooltip?.background,
      '--opus-chart-tooltip-border': tooltip?.borderColor,
      '--opus-chart-tooltip-radius': pixels(tooltip?.cornerRadius),
    } satisfies CSSProperties,
  }
}

export type ChartStylePresentation = ReturnType<typeof chartStylePresentation>
export const chartStylesKey: InjectionKey<ComputedRef<ChartStylePresentation>> = Symbol('chartStyles')
export const chartSeriesIDsKey: InjectionKey<ComputedRef<readonly ChartID[]>> = Symbol('chartSeriesIDs')
/** Paints the names of marks, for the charts that write them on or beside their marks. */
export const chartMarkNamesKey: InjectionKey<() => ChartMarkNames> = Symbol('chartMarkNames')

export function chartStyleNumber(value: number | undefined, fallback: number, maximum = Infinity) {
  return value !== undefined && Number.isFinite(value) && value >= 0 ? Math.min(value, maximum) : fallback
}

function pixels(value: number | undefined) {
  return value !== undefined && Number.isFinite(value) && value >= 0 ? `${value}px` : undefined
}

/** The space a painted mark leaves on each side of its slot, given the default inset and an optional width style. */
export function chartBarInset(size: number, defaults: number, style: ChartBarStyle | undefined, defaultRatio: number) {
  if (style?.widthRatio === undefined && style?.maxWidth === undefined) return defaults
  const width = size * chartStyleNumber(style.widthRatio, defaultRatio, 1)
  return (size - Math.min(width, chartStyleNumber(style.maxWidth, width))) / 2
}

/** The share of its slot a bar fills, and the pixels it stops growing at, while no style says otherwise. */
const chartBarRatio = 0.66
const chartBarMaximum = 48

/** Gap between bars that share a category, narrow enough that the group reads as one unit. */
const chartGroupedBarGap = 2

/** The inset of a bar across its short side. Adjoining bars, as in a histogram, keep only a hairline gap. */
export function chartBarSlotInset(size: number, style: ChartBarStyle | undefined, adjoining: boolean) {
  return chartBarInset(size, adjoining ? Math.min(0.75, size / 4) : Math.max(size * (1 - chartBarRatio) / 2, (size - chartBarMaximum) / 2),
    style, adjoining ? 1 : chartBarRatio)
}

/** The width style of a bar layer as the body its chart places. The body and the inset above give the same thickness. */
export function chartBarBody(style: ChartBarStyle | undefined): ChartBarBody {
  const ratio = chartStyleNumber(style?.widthRatio, chartBarRatio, 1)
  if (ratio === 0) return { maximum: 0, gap: chartGroupedBarGap }
  const maximum = chartStyleNumber(style?.maxWidth, style?.widthRatio === undefined ? chartBarMaximum : Infinity)
  return { ratio, gap: chartGroupedBarGap, ...(maximum === Infinity ? {} : { maximum }) }
}

/** Resizes a bar around its center when a single datum has a width of its own; every other bar is painted where the chart placed it. */
export function chartBodySpan(start: number, thickness: number, slot: number, style: ChartBarStyle | undefined): readonly [start: number, thickness: number] {
  if (style?.widthRatio === undefined && style?.maxWidth === undefined) return [start, thickness]
  const own = slot - chartBarSlotInset(slot, style, false) * 2
  return [start + (thickness - own) / 2, own]
}

/**
 * The painted start and thickness of a bar across its category axis. `start` and `size` describe
 * its slot; bars that share a category band keep their thickness and close up around the band's
 * center, so the space between groups stays wider than the space inside one. `ascending` tells
 * whether slot order runs toward larger pixel positions.
 */
export function chartBarSpan(start: number, size: number, style: ChartBarStyle | undefined, details: {
  readonly adjoining: boolean
  readonly slot?: Readonly<{ index: number; count: number }> | undefined
  readonly ascending?: boolean
}): readonly [start: number, thickness: number] {
  const inset = chartBarSlotInset(size, style, details.adjoining)
  const thickness = size - inset * 2
  const { slot } = details
  if (!slot || slot.count <= 1 || details.adjoining) return [start + inset, thickness]
  const order = details.ascending === false ? slot.count - 1 - slot.index : slot.index
  const gap = Math.min(chartGroupedBarGap, inset * 2)
  const group = slot.count * thickness + (slot.count - 1) * gap
  // Every term is linear in `start`, so a bar keeps its place in the group while it moves.
  return [start - order * size + (slot.count * size - group) / 2 + order * (thickness + gap), thickness]
}

/** The inset of a waterfall step across its width and of an interval across its height. */
export function chartStepInset(size: number, style: ChartBarStyle | undefined, kind: 'waterfall' | 'interval') {
  return chartBarInset(size, Math.max(size * 0.18, (size - (kind === 'waterfall' ? 64 : 28)) / 2), style, 0.64)
}

export function chartDash(dash: readonly number[] | undefined, fallback: number[]) {
  return dash?.every(value => Number.isFinite(value) && value >= 0) ? [...dash] : fallback
}

export function mergeChartMarkStyle<T>(base: T | undefined, override: T | undefined): T | undefined {
  return base && override ? { ...base, ...override } : override ?? base
}

export function chartMarkStyle<Kind extends MarkStyleKind>(options: ChartStyles | undefined, kind: Kind, series?: ChartID) {
  return mergeChartMarkStyle(options?.[kind], series === undefined ? undefined : options?.bySeries?.get(series)?.[kind])
}

export function chartSwatch(index: number, presentation?: ChartStylePresentation, id?: ChartID | null, series?: ChartID, kind?: MarkStyleKind) {
  if (kind) {
    const base = chartMarkStyle(presentation?.options, kind, series)
    const datum: ChartMarkStyles | undefined = id == null ? undefined : presentation?.options?.byID?.get(id)
    const mark = mergeChartMarkStyle(base, datum?.[kind])
    const color = (kind === 'line' ? datum?.point?.fill : undefined)
      ?? (mark && 'fill' in mark ? mark.fill : undefined) ?? (mark && 'stroke' in mark ? mark.stroke : undefined)
    if (color) return color
  }
  return `var(${chartSeriesColor(index, presentation?.count)})`
}
