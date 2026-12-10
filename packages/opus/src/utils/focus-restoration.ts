export function captureFocus(root: Element | null | undefined) {
  if (!root) return;
  const document = root.ownerDocument;
  const element = document.activeElement;
  if (!element || !root.contains(element)) return;

  return {
    element,
    get status(): "retained" | "lost" | "moved" {
      const active = document.activeElement;
      if (active === element) return "retained";
      return active === document.body ? "lost" : "moved";
    },
  };
}
