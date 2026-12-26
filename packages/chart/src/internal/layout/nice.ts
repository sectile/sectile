// Round linear steps are 1, 2, 2.5 and 5 × 10^n. Rank 4n + i names `multipliers[i] × 10^n`,
// so the next coarser step is always rank + 1.
const multipliers = [1, 2, 2.5, 5]
const tolerance = 1e-9

/** The farthest moment a Date holds, on both sides of the epoch. */
export const MAXIMUM_EPOCH_MILLISECONDS = 8.64e15

/** The rank of the smallest round step at or above a positive finite `minimum`, otherwise NaN. */
export function niceRank(minimum: number): number {
  if (!(minimum > 0) || !Number.isFinite(minimum)) return Number.NaN
  const exponent = Math.floor(Math.log10(minimum))
  const factor = minimum / 10 ** exponent * (1 - tolerance)
  return exponent * 4 + multipliers.filter(value => value < factor).length
}

/** The `index`-th multiple of a ranked step. Fractional steps divide by a power of ten, so 0.3 stays exact. */
export function niceMultiple(rank: number, index: number): number {
  const exponent = Math.floor(rank / 4)
  const scaled = index * multipliers[rank - exponent * 4]!
  // Adding zero turns a negative zero into zero.
  return (exponent < 0 ? scaled / 10 ** -exponent : scaled * 10 ** exponent) + 0
}

/** The indices of the first and last multiples of a ranked step inside `[minimum, maximum]`. */
export function innerMultiples(minimum: number, maximum: number, rank: number): readonly [number, number] {
  const step = niceMultiple(rank, 1)
  return [Math.ceil(nudge(minimum / step, -1)), Math.floor(nudge(maximum / step, 1))]
}

/**
 * Extends an automatic linear extent outward to multiples of the finest round step that spans it
 * in at most `count - 1` intervals, so `count` ticks can start and end on its edges.
 */
export function niceExtent(minimum: number, maximum: number, count: number): Readonly<{ minimum: number; maximum: number }> {
  const intervals = Math.max(1, count - 1)
  // So far from zero that a step is a few of the smallest differences between numbers, no edge is rounder than another.
  if (Math.max(Math.abs(minimum), Math.abs(maximum)) * Number.EPSILON * 32 > (maximum - minimum) / intervals) return { minimum, maximum }
  const first = niceRank((maximum - minimum) / intervals)
  // Every four ranks multiply the step by ten, so a few coarser steps always fit.
  for (let rank = first; rank < first + 8; rank += 1) {
    const step = niceMultiple(rank, 1)
    const start = Math.floor(nudge(minimum / step, 1))
    const end = Math.ceil(nudge(maximum / step, -1))
    if (end - start > intervals) continue
    // An edge that rounding left just inside the extent stays where the extent has it.
    const nice = { minimum: Math.min(minimum, niceMultiple(rank, start)), maximum: Math.max(maximum, niceMultiple(rank, end)) }
    return Number.isFinite(nice.minimum) && Number.isFinite(nice.maximum) && nice.minimum < nice.maximum ? nice : { minimum, maximum }
  }
  return { minimum, maximum }
}

/** Whether `value` is a whole multiple of `unit`, within floating-point tolerance. */
export function wholeMultiple(value: number, unit: number): boolean {
  const ratio = value / unit
  return Math.abs(ratio - Math.round(ratio)) <= slack(ratio)
}

// Moves a ratio across a rounding boundary only when floating-point error put it there.
function nudge(ratio: number, direction: 1 | -1): number {
  return ratio + direction * slack(ratio)
}

/** How far rounding may have moved a ratio, which grows with the ratio and never comes near the next whole number. */
function slack(ratio: number): number {
  return Math.min(Math.max(tolerance, Math.abs(ratio) * Number.EPSILON * 8), 0.25)
}
