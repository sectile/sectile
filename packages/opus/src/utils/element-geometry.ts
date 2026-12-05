type Size = Pick<DOMRectReadOnly, "width" | "height">;
type Bounds = Pick<DOMRectReadOnly, "left" | "top" | "width" | "height">;
type Scale = Readonly<{ x: number; y: number }>;
type ClientFrame = Readonly<{ left: number; top: number; scale: Scale }>;

function clientScale(bounds: Size, layout: Size): Scale | undefined {
  if (!bounds.width || !bounds.height || !layout.width || !layout.height) return;
  return { x: bounds.width / layout.width, y: bounds.height / layout.height };
}

export function readElementScale(element: HTMLElement, bounds: Size) {
  return clientScale(bounds, { width: element.offsetWidth, height: element.offsetHeight });
}

export function viewportClientFrame(bounds: Bounds, viewport: Size): ClientFrame | undefined {
  const scale = clientScale(bounds, viewport);
  if (scale) return { left: bounds.left, top: bounds.top, scale };
}

/** The origin is the absolute-positioning origin of an axis-aligned, positively scaled element. */
export function elementPositioningFrame(element: HTMLElement): ClientFrame | undefined {
  const bounds = element.getBoundingClientRect();
  const scale = readElementScale(element, bounds);
  if (!scale) return;
  return {
    left: bounds.left + (element.clientLeft - element.scrollLeft) * scale.x,
    top: bounds.top + (element.clientTop - element.scrollTop) * scale.y,
    scale,
  };
}

export function clientPointToLocal(frame: ClientFrame, x: number, y: number) {
  return { x: (x - frame.left) / frame.scale.x, y: (y - frame.top) / frame.scale.y };
}

export function clientRectToLocal(frame: ClientFrame, bounds: Bounds) {
  return {
    ...clientPointToLocal(frame, bounds.left, bounds.top),
    width: bounds.width / frame.scale.x,
    height: bounds.height / frame.scale.y,
  };
}
