import type { ResolvedChartAxis } from '../layout/layout.contracts.js'
import type { ChartProjection } from '../projection/project.js'
import { categoriesChanged, rollingAxis, sameChartAxes, sameChartAxis } from './axis-tween.js'
import type { ChartFrame } from './chart-frame.js'
import { chartEaseOut } from './easing.js'
import { sameChartViewport, tweenChartFrame } from './frame-tween.js'

/** What makes a chart move: `categories` where an axis has other categories than before, `values` everywhere else. */
export type ChartMotionKind = 'categories' | 'values'

export interface ChartMotion {
  readonly start: number
  readonly end: number
  /** The frame the motion ends at. Draw it from `end` on instead of asking for another frame. */
  readonly target: ChartFrame
  /** The axis whose window rolls on during the motion. */
  readonly rolling?: ResolvedChartAxis
  /** The frame at a time between `start` and `end`. The next call writes its typed arrays again. */
  at(now: number): ChartFrame
}

export interface ChartMotionContext {
  readonly now: number
  /** The motion on screen, which the new one takes over from. */
  readonly running?: ChartMotion | null
  /** The frame on screen, where that is neither the previous projection nor a running motion. */
  readonly from?: ChartFrame
  /** Set where the change comes from a view that a person is still moving, or from the end of such a move. */
  readonly view?: 'moving' | 'settled' | undefined
}

/**
 * Decides how a chart gets from its previous projection to the next frame. Null means at once. The running motion
 * comes back unchanged where it already leads there.
 */
export type ChartMotionPlanner = (previous: ChartProjection, next: ChartFrame, context: ChartMotionContext) => ChartMotion | null

export interface ChartMotionOptions {
  /** Milliseconds a motion takes. Zero shows a change at once. It is read whenever a motion starts. */
  readonly duration: number | ((kind: ChartMotionKind) => number)
  /** Turns the elapsed share of the time into the share of the way. */
  readonly easing?: (progress: number) => number
}

export function createChartMotionPlanner(options: ChartMotionOptions): ChartMotionPlanner {
  const { duration, easing = chartEaseOut } = options
  return (previous, next, { now, running, from, view }) => {
    // The chart follows the hand of a person without a delay.
    if (view === 'moving') return null
    const active = running && now < running.end ? running : null
    // An axis-only change can keep the generation of the data.
    if (previous.generation === next.generation && sameChartAxes(previous, next)) {
      return active && sameChartViewport(previous, next) ? active : null
    }
    const planned = typeof duration === 'number' ? duration : duration(categoriesChanged(previous, next) ? 'categories' : 'values')
    if (!Number.isFinite(planned) || planned <= 0) return null
    const rolling = rollingAxis(previous, next)
    const before = active?.rolling
    const continues = !rolling && view !== 'settled' && before !== undefined
      && next.layout?.axes.some(({ axis }) => sameChartAxis(before, axis)) === true
    // A change of values inside a rolling window keeps the axis on its original curve.
    const end = active && continues ? active.end : now + planned
    const tween = tweenChartFrame(active?.at(now) ?? from ?? previous, next, { navigating: view === 'settled', scrollingAxisID: before?.id })
    if (tween === undefined) return null
    const axis = rolling ?? (continues ? before : undefined)
    return {
      start: now,
      end,
      target: next,
      ...(axis === undefined ? {} : { rolling: axis }),
      at: (time) => tween(easing(Math.min(1, Math.max(0, (time - now) / (end - now))))),
    }
  }
}
