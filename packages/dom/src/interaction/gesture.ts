/** Native gesture admission, shared by surfaces without owning their state. */
export function eventOrigin(event: Event): Element | undefined {
  for (const target of event.composedPath()) {
    if ((target as Node).nodeType === 1) return target as Element
  }
  return (event.target as Node | null)?.nodeType === 1 ? event.target as Element : undefined
}

/** A touch never rests on an element, so it neither opens nor holds what a resting pointer does. */
export function pointerRests(event: Event): boolean { return (event as PointerEvent).pointerType !== 'touch' }

/** Native transform admission shared by coordinate projection and focus visibility. */
export function hasPositiveAxisAlignedTransform(style: CSSStyleDeclaration, view: { readonly DOMMatrixReadOnly?: typeof DOMMatrixReadOnly }): boolean {
  if (style.rotate && style.rotate !== 'none' && style.rotate !== '0deg' || style.perspective && style.perspective !== 'none') return false
  if (style.scale && style.scale !== 'none' && style.scale.split(/\s+/u).some(value => !(Number.parseFloat(value) > 0))) return false
  if (style.transform && style.transform !== 'none') {
    if (typeof view.DOMMatrixReadOnly !== 'function') return false
    const matrix = new view.DOMMatrixReadOnly(style.transform)
    if (!matrix.is2D || matrix.b !== 0 || matrix.c !== 0 || matrix.a <= 0 || matrix.d <= 0) return false
  }
  return true
}

export function gestureParent(element: Element): Element | null {
  return element.assignedSlot ?? element.parentElement ?? (element.getRootNode() as ShadowRoot).host ?? null
}

/** Whether a node is a container or lies inside it, also through the shadow trees between them. */
export function within(node: Node, container: Node): boolean {
  for (let current: Node | null = node; current !== null; current = gestureParent(current as Element)) if (current === container) return true
  return false
}

/**
 * What lies on top at a point of the window, in the tree that the element is in. A document names only the host of a
 * shadow tree. Undefined where the platform does not tell.
 */
export function elementAt(element: Element, x: number, y: number): Element | null | undefined {
  const tree = element.getRootNode?.() as Partial<DocumentOrShadowRoot> | undefined
  return typeof tree?.elementFromPoint === 'function' ? tree.elementFromPoint(x, y) : element.ownerDocument?.elementFromPoint?.(x, y)
}

/** What a person presses for its own sake, wherever it stands. */
export const CONTROLS = 'input, textarea, select, button, a[href], summary, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"]), [role="button"], [role="slider"], [role="spinbutton"], [role="textbox"], [role="combobox"], [role="checkbox"], [role="radio"], [role="switch"], [role="listbox"], [role="grid"], [role="tree"], [role="treegrid"], [role="menu"], [role="tablist"]'

export function protectsNativeInteraction(origin: Element, root: HTMLElement, ignoreAttribute?: string): boolean {
  for (let element: Element | null = origin; element !== null; element = gestureParent(element)) {
    if (element.matches(CONTROLS)
      || (ignoreAttribute !== undefined && element.hasAttribute(ignoreAttribute))) return true
    if (element === root) break
  }
  return false
}
