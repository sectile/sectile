export function isFocusReturnTarget(target: HTMLElement | null | undefined): boolean {
  return target == null || (target.nodeType === 1 && typeof target.focus === 'function' && target.ownerDocument != null);
}

export function availableFocusTarget(element: HTMLElement): boolean {
  if (element.isConnected === false || element.hasAttribute?.('disabled') || element.closest?.('[hidden],[inert],[aria-hidden="true"],:disabled')) return false;
  const view = element.ownerDocument?.defaultView;
  if (view?.getComputedStyle === undefined) return true;
  const targetStyle = view.getComputedStyle(element);
  if (targetStyle.visibility === 'hidden' || targetStyle.visibility === 'collapse') return false;
  for (let node: HTMLElement | null = element; node !== null; node = node.parentElement) {
    const style = node === element ? targetStyle : view.getComputedStyle(node);
    if (style.display === 'none' || style.contentVisibility === 'hidden') return false;
  }
  return true;
}

export function focusElement(element: HTMLElement | undefined): void {
  element?.focus?.({ preventScroll: true });
}

export function restoreOutsideFocus(root: HTMLElement, target: HTMLElement | undefined, fallback: HTMLElement | undefined): void {
  const tryFocus = (candidate: HTMLElement | undefined): boolean => {
    if (candidate === undefined || candidate.ownerDocument !== root.ownerDocument
      || root.contains(candidate) || !availableFocusTarget(candidate)) return false;
    const scope = candidate.getRootNode?.() as Document | ShadowRoot | undefined;
    const previous = scope?.activeElement;
    focusElement(candidate);
    // Respect a different target chosen by a synchronous native focus handler.
    return scope === undefined || scope.activeElement === candidate || scope.activeElement !== previous;
  };
  if (!tryFocus(target) && fallback !== target) tryFocus(fallback);
}
