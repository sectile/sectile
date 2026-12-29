/**
 * How much a transform scales a box: its size on the screen over its size in the layout. The layout sizes an element
 * reports are rounded, so a difference of up to a pixel is no scale. A ResizeObserver tells the size exactly, which also
 * shows the end of an animation that scales. `exact` counts while it fits `layout`, as it can be of an earlier layout.
 */
export function clientScale(client: number, layout: number, exact?: number): number {
  const known = exact !== undefined && Math.abs(exact - layout) < 1
  const size = known ? exact : layout
  // A size on the screen is told in steps of up to a sixtieth of a pixel.
  return client > 0 && size > 0 && Math.abs(client - size) > (known ? 1 / 16 : 1) ? client / size : 1
}
