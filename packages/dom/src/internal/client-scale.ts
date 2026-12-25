/**
 * How much a transform scales a box: its size on the screen over its size in the layout. The layout sizes an element
 * reports are rounded, so a difference of up to a pixel is no scale.
 */
export function clientScale(client: number, layout: number): number {
  return client > 0 && layout > 0 && Math.abs(client - layout) > 1 ? client / layout : 1
}
