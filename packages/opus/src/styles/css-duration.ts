import { prefersReducedMotion } from '../utils/reduced-motion'

export function readCssDuration(style: Pick<CSSStyleDeclaration, 'getPropertyValue'>, property: string) {
  const token = style.getPropertyValue(property).trim()
  return Number.parseFloat(token) * (token.endsWith('ms') ? 1 : 1000)
}

/**
 * Whether motion runs for `element`. Motion is off when the reader asks for less of it, or when the author sets
 * `--opus-motion-standard` to `0s`; the operating system's preference zeroes the same token in the stylesheet,
 * so one value decides for both. A page without the stylesheet has no token and keeps its motion.
 * It reads computed style, so call it when an animation or scroll starts, never inside a frame loop.
 */
export function isMotionEnabled(element: Element) {
  if (prefersReducedMotion(element.ownerDocument)) return false
  const view = element.ownerDocument.defaultView
  // An environment without computed style has no stylesheet and so no token.
  const read = typeof getComputedStyle === 'function' ? getComputedStyle : view?.getComputedStyle?.bind(view)
  return read === undefined || readCssDuration(read(element), '--opus-motion-standard') !== 0
}
