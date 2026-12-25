/** How long the reveal of `hidden` pixels of text takes: a steady pace, never abrupt. */
export function overflowRevealDuration(hidden: number): number {
  return Math.max(180, Math.abs(hidden) * 20)
}
