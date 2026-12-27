/** Quick at first, then settles gently into place. */
export function chartEaseOut(progress: number): number {
  return 1 - (1 - progress) ** 3
}

/** Starts and ends gently. */
export function chartEaseInOut(progress: number): number {
  return progress * progress * (3 - 2 * progress)
}

export function mix(from: number, to: number, progress: number): number {
  return from + (to - from) * progress
}
