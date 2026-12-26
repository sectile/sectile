/** The focused element in the tree that holds `node`. For focus inside a shadow tree the document only names the host. */
export function focusedElementOf(node: Node | null | undefined): HTMLElement | null {
  // A custom renderer's nodes have no document, and no focus to keep.
  const scope = node?.getRootNode?.() as Partial<DocumentOrShadowRoot> | undefined
  return (scope?.activeElement ?? node?.ownerDocument?.activeElement ?? null) as HTMLElement | null
}

/** Whether the element or something inside it has focus, also within a shadow root. */
export function containsFocus(element: HTMLElement): boolean {
  return element.contains(focusedElementOf(element))
}

/** True while nothing has focus, as after rendering removed the element that had it. */
export function isFocusDropped({ ownerDocument: { activeElement, body } }: HTMLElement): boolean {
  return activeElement === null || activeElement === body
}
