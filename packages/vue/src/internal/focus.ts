/** Whether the element or something inside it has focus, also within a shadow root. */
export function containsFocus(element: HTMLElement): boolean {
  return element.contains((element.getRootNode() as Document | ShadowRoot).activeElement ?? null)
}

/** True while nothing has focus, as after rendering removed the element that had it. */
export function isFocusDropped({ ownerDocument: { activeElement, body } }: HTMLElement): boolean {
  return activeElement === null || activeElement === body
}
