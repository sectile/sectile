/** How long the pointer or focus rests on cut-off text before it scrolls into view. */
export const OVERFLOW_REVEAL_DELAY = 300

/** How long the reveal of `hidden` pixels of text takes: a steady pace, never abrupt. */
export function overflowRevealDuration(hidden: number): number {
  return Math.max(180, Math.abs(hidden) * 20)
}
