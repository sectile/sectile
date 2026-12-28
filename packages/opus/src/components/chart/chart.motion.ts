import { chartEaseOut } from '@sectile/chart/frame'

// Share of an entrance that later marks wait, so marks rise one after another along their axis.
const chartRevealStagger = 0.4

/**
 * The eased reveal of a mark at `offset`, from 0 at the start of its axis to 1 at the end,
 * after `progress` of the entrance time. Leaving runs the same curve backwards.
 */
export function chartRevealProgress(progress: number, offset: number) {
  if (progress >= 1) return 1
  const local = (progress - chartRevealStagger * Math.min(1, Math.max(0, offset))) / (1 - chartRevealStagger)
  return local <= 0 ? 0 : local >= 1 ? 1 : chartEaseOut(local)
}

/** Where a bar rises from: its value zero, or the end next to it where zero lies outside the bar. */
export function barBaseline(start: number, size: number, zero: number | null | undefined, horizontal: boolean) {
  return Math.min(start + size, Math.max(start, zero ?? (horizontal ? start : start + size)))
}

export interface ChartBounds {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/** Time constant in milliseconds of what follows the pointer: the tooltip and the band around the marks it describes. */
const chartFollowTime = 120

/**
 * Advances the presented bounds toward the target by a share of the remaining gap.
 * The speed is proportional to the distance, so a long move starts fast and every move
 * slows down as it lands.
 */
export function followChartBounds(current: ChartBounds, target: ChartBounds, elapsed: number) {
  const share = 1 - Math.exp(-Math.min(64, Math.max(0, elapsed)) / chartFollowTime)
  const next = {
    x: current.x + (target.x - current.x) * share,
    y: current.y + (target.y - current.y) * share,
    width: current.width + (target.width - current.width) * share,
    height: current.height + (target.height - current.height) * share,
  }
  const settled = Math.max(Math.abs(target.x - next.x), Math.abs(target.y - next.y),
    Math.abs(target.width - next.width), Math.abs(target.height - next.height)) < 0.25
  return { bounds: settled ? target : next, settled }
}
