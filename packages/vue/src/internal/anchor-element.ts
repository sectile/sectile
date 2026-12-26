import type { AnchorElement } from '@sectile/dom/position'

/** What opened a popup or what it stands at, when it is an element: one of HTML, or a shape of a drawing. */
export function anchorElementOf(candidate: unknown): AnchorElement | undefined {
  return typeof Element !== 'undefined' && candidate instanceof Element ? candidate as AnchorElement : undefined
}
