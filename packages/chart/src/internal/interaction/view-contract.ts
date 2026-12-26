import type { ChartAxisView, ChartAxisViewWindow, ChartTrailingViewWindow, ChartViewState } from '../../contract.js'
import type { ChartScaleKind } from '../../scale.js'
import type { StableID } from '@sectile/core'

export function normalizeTrailingView(value: unknown, scale: ChartScaleKind): ChartTrailingViewWindow | null {
  if (value === null || typeof value !== 'object') return null
  const input = value as Record<string, unknown>
  if (input['kind'] === 'duration' && scale === 'temporal') {
    const milliseconds = input['milliseconds'] as number
    if (Number.isFinite(milliseconds) && milliseconds > 0) {
      return Object.freeze({ kind: 'duration', milliseconds })
    }
  }
  if (input['kind'] === 'categories' && scale === 'categorical') {
    const count = input['count'] as number
    if (Number.isSafeInteger(count) && count > 0) return Object.freeze({ kind: 'categories', count })
  }
  return null
}

export function sameTrailingView(left: ChartTrailingViewWindow | undefined, right: ChartTrailingViewWindow | undefined): boolean {
  return left === right || (left !== undefined && right !== undefined && left.kind === right.kind && trailingSpan(left) === trailingSpan(right))
}

export function trailingSpan(window: ChartTrailingViewWindow): number {
  return window.kind === 'duration' ? window.milliseconds : window.count
}

export function windowStart(window: ChartAxisViewWindow): number {
  return window.kind === 'continuous' ? window.minimum : window.start
}

export function windowEnd(window: ChartAxisViewWindow): number {
  return window.kind === 'continuous' ? window.maximum : window.end
}

/** The two ends of a window in the unit its span limits are given in; a logarithmic axis counts in natural logarithms. */
export function windowBounds(scale: ChartScaleKind, window: ChartAxisViewWindow): { readonly start: number; readonly end: number } {
  const start = windowStart(window)
  const end = windowEnd(window)
  return scale === 'logarithmic' ? { start: Math.log(start), end: Math.log(end) } : { start, end }
}

/**
 * The span limits that hold on an axis of `baseSpan`. Data shorter than the least span is shown whole, and the slots of
 * a categorical axis are counted whole.
 */
export function viewSpanLimits(
  axis: Pick<ChartAxisView, 'scale' | 'minimumSpan' | 'maximumSpan'>, baseSpan: number,
): { readonly minimum: number; readonly maximum: number } {
  const minimum = axis.minimumSpan ?? 0
  const maximum = axis.maximumSpan ?? baseSpan
  if (axis.scale !== 'categorical') return { minimum: Math.min(baseSpan, minimum), maximum: Math.min(baseSpan, maximum) }
  const slots = Math.min(baseSpan, Math.max(1, Math.ceil(minimum)))
  return { minimum: slots, maximum: Math.min(baseSpan, Math.max(slots, Math.floor(maximum))) }
}

/** Whether a window keeps the span limits of its axis, but for the rounding of its two ends. */
export function withinSpanLimits(
  axis: Pick<ChartAxisView, 'scale' | 'base' | 'minimumSpan' | 'maximumSpan'>, window: ChartAxisViewWindow,
): boolean {
  const base = windowBounds(axis.scale, axis.base)
  const { start, end } = windowBounds(axis.scale, window)
  const limits = viewSpanLimits(axis, base.end - base.start)
  const rounding = 8 * Number.EPSILON
    * Math.max(axis.scale === 'logarithmic' ? 1 : 0, Math.abs(base.start), Math.abs(base.end))
  return end > start && end - start >= limits.minimum - rounding && end - start <= limits.maximum + rounding
}

export function sameWindow(left: ChartAxisViewWindow | undefined, right: ChartAxisViewWindow | undefined): boolean {
  return left === right || (left !== undefined && right !== undefined && left.kind === right.kind
    && windowStart(left) === windowStart(right) && windowEnd(left) === windowEnd(right))
}

export function sameAxisBase<ID extends StableID>(left: ChartAxisView<ID>, right: ChartAxisView<ID>): boolean {
  return left === right || (left.axisID === right.axisID && left.orientation === right.orientation && left.scale === right.scale
    && sameWindow(left.base, right.base) && sameWindow(left.initial ?? left.visible, right.initial ?? right.visible)
    && left.minimumSpan === right.minimumSpan && left.maximumSpan === right.maximumSpan && left.update === right.update
    && sameTrailingView(left.trailing, right.trailing) && sameViewIDs(left.categories, right.categories))
}

export function sameViewIDs(left: readonly StableID[] | undefined, right: readonly StableID[] | undefined): boolean {
  if (left === right) return true
  if (left === undefined || right === undefined || left.length !== right.length) return false
  for (let index = 0; index < left.length; index += 1) if (left[index] !== right[index]) return false
  return true
}

export function sameAxisView<ID extends StableID>(left: ChartAxisView<ID>, right: ChartAxisView<ID>): boolean {
  return left === right || (left.revision === right.revision && left.followingEnd === right.followingEnd
    && sameWindow(left.visible, right.visible) && sameAxisBase(left, right))
}

export function sameChartView<ID extends StableID>(left: ChartViewState<ID> | null, right: ChartViewState<ID> | null): boolean {
  return left?.revision === right?.revision && sameViewDomain(left, right, sameAxisView)
}

export function sameViewDomain<ID extends StableID>(
  left: ChartViewState<ID> | null,
  right: ChartViewState<ID> | null,
  compare: (left: ChartAxisView<ID>, right: ChartAxisView<ID>) => boolean = sameAxisBase,
): boolean {
  if (left === right) return true
  if (left === null || right === null || left.axes.length !== right.axes.length) return false
  for (let index = 0; index < left.axes.length; index += 1) {
    const a = left.axes[index]
    const b = right.axes[index]
    if (!a || !b || !compare(a, b)) return false
  }
  return true
}
