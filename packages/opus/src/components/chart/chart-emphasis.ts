import type { InjectionKey, ShallowRef } from 'vue'
import type { ChartID } from './chart-data'

/** Opacity a series keeps while another series is in focus. */
export const chartRecededOpacity = 0.2
/** Extra stroke width of the focused line in CSS pixels. */
export const chartFocusedLineWidth = 0.5
const recedeDuration = 160

/** Opacity of filled marks outside the inspected group. */
export const chartGroupRecededOpacity = 0.4

/** A point the renderer marks for an inspected group, such as a band's bound, in projection coordinates. */
export interface ChartEmphasisMarker {
  readonly x: number
  readonly y: number
  readonly layerIndex: number
}

/** The marks a shared tooltip describes, all at one position along the category axis. */
export interface ChartEmphasisGroup {
  readonly ids: ReadonlySet<ChartID>
  /** Projection coordinate of the group along the category axis. */
  readonly position: number
  /** The category axis runs vertically, as in a horizontal bar chart. */
  readonly horizontal: boolean
  /** Draw a guide line through the group, which has line or point marks. */
  readonly guide: boolean
  /** Points of the group that have no mark of their own, such as the bounds of a band. */
  readonly markers?: readonly ChartEmphasisMarker[]
}

/** The painted extent of the filled marks a tooltip describes, in projection coordinates. */
export interface ChartEmphasisBand {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/** Space the highlight band leaves around the marks it surrounds, in CSS pixels. */
export const chartEmphasisBandPadding = 6

export interface ChartEmphasisSource {
  /** The datum the pointer inspects. `undefined` defers to the chart's active datum. */
  readonly inspected?: () => ChartID | null | undefined
  /** The group a shared tooltip describes. */
  readonly group?: () => ChartEmphasisGroup | undefined
  /** The filled marks a tooltip describes, which the renderer surrounds with a highlight beneath them. */
  readonly band?: () => ChartEmphasisBand | undefined
  /** A series pointed at outside the plot, such as a legend item. */
  readonly series?: () => ChartID | undefined
  readonly onFocusChange?: (series: ChartID | undefined) => void
}

export interface ChartEmphasisState {
  /** Written by the tooltip while the pointer inspects a datum it picked itself. */
  readonly inspected: ShallowRef<ChartID | null | undefined>
  /** Written by a shared tooltip while it describes a group. */
  readonly group: ShallowRef<ChartEmphasisGroup | undefined>
  /** Written by the tooltip while it describes filled marks. */
  readonly band: ShallowRef<ChartEmphasisBand | undefined>
  /** Written by the legend while the pointer is over a series item. */
  readonly series: ShallowRef<ChartID | undefined>
  /** The series currently in focus, as painted. */
  readonly focus: ShallowRef<ChartID | undefined>
}

export const chartEmphasisKey: InjectionKey<ChartEmphasisState> = Symbol('chartEmphasis')

/**
 * Tracks how far each series recedes while another one is in focus.
 * A level of 0 is full strength and 1 is fully receded.
 */
export function createChartSeriesRecede() {
  let focus: ChartID | undefined
  let from = new Map<ChartID, number>()
  let start = Number.NEGATIVE_INFINITY
  let duration = 0

  const targetOf = (series: ChartID | undefined) => focus === undefined || series === focus ? 0 : 1

  function level(series: ChartID | undefined, now: number) {
    const to = targetOf(series)
    const elapsed = now - start
    if (duration <= 0 || elapsed >= duration || series === undefined) return to
    const initial = from.get(series) ?? to
    const eased = 1 - (1 - elapsed / duration) ** 3
    return initial + (to - initial) * eased
  }

  return {
    get focus() { return focus },
    /** Returns true when the focus changed. */
    set(next: ChartID | undefined, series: readonly ChartID[], now: number, animate: boolean) {
      if (next === focus) return false
      // Sample before switching so an interrupted fade continues from where it is.
      from = new Map(series.map(id => [id, level(id, now)]))
      focus = next
      start = now
      duration = animate ? recedeDuration : 0
      return true
    },
    level,
    opacity(series: ChartID | undefined, now: number) {
      return 1 - (1 - chartRecededOpacity) * level(series, now)
    },
    running(now: number) {
      return duration > 0 && now - start < duration
    },
  }
}
