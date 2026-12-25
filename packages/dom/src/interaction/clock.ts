/** Native timer input, independent of any widget duration policy. */
export function isNativeIntervalDelay(value: number): boolean {
  return Number.isFinite(value) && value >= 1 && value <= 2147483647
}

export interface IntervalClock {
  /** Counts the time from now on, or stops. */
  sync(active: boolean): void
  /** Tells at once of the time that passed since the last tick, so that whatever comes next finds it counted. */
  flush(): void
}

/**
 * Tells of the time that passes, in whole milliseconds, on the one native schedule of its owner. It reads a clock that
 * only goes forward, so neither a late tick nor another time of the day changes how long something takes.
 */
export function createIntervalClock(intervalMs: number, onTick: (elapsedMs: number) => void): IntervalClock {
  let schedule: ReturnType<typeof setInterval> | undefined
  let counted = 0
  const flush = (): void => {
    if (schedule === undefined) return
    const elapsedMs = Math.floor(performance.now() - counted)
    if (elapsedMs <= 0) return
    // A part of a millisecond counts next time.
    counted += elapsedMs
    onTick(elapsedMs)
  }
  return Object.freeze({
    flush,
    sync: (active: boolean): void => {
      if (active === (schedule !== undefined)) return
      if (!active) {
        clearInterval(schedule)
        schedule = undefined
        return
      }
      counted = performance.now()
      // A callback of an earlier schedule may still be queued.
      const own = schedule = setInterval(() => { if (schedule === own) flush() }, intervalMs)
    },
  })
}
