type Size = Pick<DOMRectReadOnly, 'width' | 'height'>
type Bounds = Pick<DOMRectReadOnly, 'left' | 'top' | 'width' | 'height'>
type Scale = Readonly<{ x: number; y: number }>
type ClientFrame = Readonly<{ left: number; top: number; scale: Scale }>

function clientScale(bounds: Size, layout: Size): Scale | undefined {
  if (!bounds.width || !bounds.height || !layout.width || !layout.height) return
  return { x: bounds.width / layout.width, y: bounds.height / layout.height }
}

// offsetWidth and offsetHeight are rounded to whole pixels, so a fractional layout size (a flexible width)
// reads as a scale a little off 1 and would shrink or grow every box taken through the frame. A difference
// within that rounding is no scale.
function snapToLayout(scale: number, bounds: number, layout: number) {
  return Math.abs(bounds - layout) < 1 ? 1 : scale
}

export function readElementScale(element: HTMLElement, bounds: Size) {
  const layout = { width: element.offsetWidth, height: element.offsetHeight }
  const scale = clientScale(bounds, layout)
  if (!scale) return
  return { x: snapToLayout(scale.x, bounds.width, layout.width), y: snapToLayout(scale.y, bounds.height, layout.height) }
}

export function viewportClientFrame(bounds: Bounds, viewport: Size): ClientFrame | undefined {
  const scale = clientScale(bounds, viewport)
  if (scale) return { left: bounds.left, top: bounds.top, scale }
  return undefined
}

/** Coordinates inside the element's client box, before applying its scroll offset. */
export function elementViewportFrame(element: HTMLElement): ClientFrame | undefined {
  const bounds = element.getBoundingClientRect()
  const scale = readElementScale(element, bounds)
  if (!scale) return
  return {
    left: bounds.left + element.clientLeft * scale.x,
    top: bounds.top + element.clientTop * scale.y,
    scale,
  }
}

/** The origin is the absolute-positioning origin of an axis-aligned, positively scaled element. */
export function elementPositioningFrame(element: HTMLElement): ClientFrame | undefined {
  const frame = elementViewportFrame(element)
  if (!frame) return
  return {
    left: frame.left - element.scrollLeft * frame.scale.x,
    top: frame.top - element.scrollTop * frame.scale.y,
    scale: frame.scale,
  }
}

export function clientPointToLocal(frame: ClientFrame, x: number, y: number) {
  return { x: (x - frame.left) / frame.scale.x, y: (y - frame.top) / frame.scale.y }
}

export function clientRectToLocal(frame: ClientFrame, bounds: Bounds) {
  return {
    ...clientPointToLocal(frame, bounds.left, bounds.top),
    width: bounds.width / frame.scale.x,
    height: bounds.height / frame.scale.y,
  }
}
