/** How long the pointer or focus rests on cut-off text before it scrolls into view. */
export const OVERFLOW_REVEAL_DELAY = 300

const windowGap = 8

/** Puts the panel with the whole text over the cut-off one, so that both begin at the same place, and keeps it in the window. */
export function placeWholeText(panel: HTMLElement, cut: HTMLElement) {
  const text = cut.getBoundingClientRect()
  panel.style.setProperty('--opus-overflow-text-width', `${text.width}px`)
  const { clientWidth, clientHeight } = cut.ownerDocument.documentElement
  const { width, height } = panel.getBoundingClientRect()
  const style = getComputedStyle(panel)
  const insetX = panel.clientLeft + Number.parseFloat(style.paddingLeft)
  const insetY = panel.clientTop + Number.parseFloat(style.paddingTop)
  const left = style.direction === 'rtl' ? text.right + insetX - width : text.left - insetX
  panel.style.left = `${Math.max(windowGap, Math.min(left, clientWidth - windowGap - width))}px`
  panel.style.top = `${Math.max(windowGap, Math.min(text.top - insetY, clientHeight - windowGap - height))}px`
}

/** How long the reveal of `hidden` pixels of text takes: a steady pace, never abrupt. */
export function overflowRevealDuration(hidden: number): number {
  return Math.max(180, Math.abs(hidden) * 20)
}
