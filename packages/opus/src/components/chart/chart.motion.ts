import { chartEaseOut } from '@sectile/chart/motion'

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
