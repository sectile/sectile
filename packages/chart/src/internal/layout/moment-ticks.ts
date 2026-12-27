const second = 1_000, minute = 60 * second

export const hour: number = 60 * minute
export const day: number = 24 * hour

/** The steps of a clock that ticks sit on, up to half a day. */
export const clockSteps: readonly number[] = [
  1, 2, 5, 10, 20, 50, 100, 200, 500,
  second, 2 * second, 5 * second, 10 * second, 15 * second, 30 * second,
  minute, 2 * minute, 5 * minute, 10 * minute, 15 * minute, 30 * minute,
  hour, 2 * hour, 3 * hour, 6 * hour, 12 * hour,
]

/** The shortest time between two moments that stand for days. A day is an hour shorter when the clock of its zone changes. */
export const shortestDay: number = 22 * hour

/**
 * Which of some increasing moments get a tick when only `maximum` of them can: the first one of each clock or calendar
 * unit, for the finest unit that fits. The unit follows from how many moments there are, and a unit that began before
 * the first moment gets no tick, so the ticks stay on the same moments while a window of them rolls on.
 */
export function momentTicks(moments: readonly number[], maximum: number): readonly number[] {
  const count = moments.length
  const stride = Math.max(1, Math.ceil(count / maximum))
  const even = (): readonly number[] => Array.from({ length: Math.ceil(count / stride) }, (_, index) => index * stride)
  if (stride === 1 || maximum < 2) return even()

  let shortest = Number.POSITIVE_INFINITY
  for (let index = 1; index < count; index += 1) shortest = Math.min(shortest, moments[index]! - moments[index - 1]!)
  const daily = shortest >= shortestDay
  // Days that begin at the midnight of another zone belong to the nearest date.
  const dayOf = (moment: number): number => daily ? Math.round(moment / day) : moment / day
  // The week begins on Monday, and the first day of the epoch was a Thursday.
  const weekOf = (at: number): number => (at + 3) / 7
  const weekday = (at: number): number => Math.floor(at + 3) - Math.floor(weekOf(at)) * 7
  const used = new Array<boolean>(7).fill(false)
  for (const moment of moments) used[weekday(dayOf(moment))] = true
  const usedBefore = used.map((_, index) => used.slice(0, index).filter(Boolean).length)
  const usedDays = used.filter(Boolean).length
  /** Counts only the days of the week that occur, so that Monday follows Friday where nothing happens on a weekend. */
  const usedDay = (moment: number): number => {
    const at = dayOf(moment)
    return Math.floor(weekOf(at)) * usedDays + usedBefore[weekday(at)]! + at - Math.floor(at)
  }
  let known = Number.NaN
  let month = 0
  const monthOf = (moment: number): number => {
    const at = dayOf(moment)
    const whole = Math.floor(at)
    if (whole !== known) {
      const date = new Date(whole * day)
      known = whole
      month = date.getUTCFullYear() * 12 + date.getUTCMonth() + (date.getUTCDate() - 1) / 32
    }
    return month + (at - whole) / 32
  }

  // Each unit counts from a fixed moment, and a whole number is the first moment of one.
  const units: ((moment: number) => number)[] = []
  if (!daily) for (const step of clockSteps) units.push((moment) => moment / step)
  for (const days of [1, 2, 3, 4]) units.push((moment) => usedDay(moment) / days)
  for (const weeks of [1, 2]) units.push((moment) => weekOf(dayOf(moment)) / weeks)
  for (const months of [1, 3, 6, 12, 24, 60, 120, 240, 600, 1_200]) units.push((moment) => monthOf(moment) / months)

  for (const unit of units) {
    const first = unit(moments[0]!)
    const ticks = Number.isInteger(first) ? [0] : []
    let current = Math.floor(first)
    let size = 1
    let largest = 1
    for (let index = 1; index < count && ticks.length <= maximum + 1; index += 1) {
      const next = Math.floor(unit(moments[index]!))
      if (next === current) size += 1
      else {
        ticks.push(index)
        size = 1
        current = next
      }
      largest = Math.max(largest, size)
    }
    // How many of its largest unit fill a window stays the same while it rolls on. A holiday can make room for one more
    // unit, whose tick is left out rather than all others moved.
    if (ticks.length > maximum + 1 || Math.ceil(count / largest) > maximum) continue
    if (ticks.length < 2) return even()
    // A session that opens at half past an hour has its next whole hour right beside it.
    let last = Number.NEGATIVE_INFINITY
    return ticks.slice(-maximum).filter((index) => {
      if (index - last < largest / 2) return false
      last = index
      return true
    })
  }
  return even()
}
