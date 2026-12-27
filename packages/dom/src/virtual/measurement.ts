import type { StableID } from '@sectile/core'
import type { VirtualMeasurementResolver } from './virtual.contracts.js'
import type { ExtentUpdate } from '@sectile/virtual/extent-index'

/**
 * The border box an element has in the layout. A dialog that opens shows its content smaller for a moment, and a size
 * read from the screen then would stay, because no observer tells about a transform. The entry of an observer saves a
 * look at the style of an element that nothing transforms.
 */
export function readLayoutSize(element: HTMLElement, entry?: ResizeObserverEntry): Readonly<{ width: number; height: number }> {
  const shown = element.getBoundingClientRect()
  const box = entry?.borderBoxSize?.[0]
  // A vertical writing mode swaps the two sizes of the entry.
  if (box !== undefined && (isSize(shown, box.inlineSize, box.blockSize) || isSize(shown, box.blockSize, box.inlineSize))) return shown
  const style = element.ownerDocument?.defaultView?.getComputedStyle?.(element)
  if (style === undefined) return shown
  const read = (size: string, edges: readonly string[]): number => {
    const value = Number.parseFloat(size)
    return style.boxSizing === 'border-box' ? value : edges.reduce((sum, edge) => sum + (Number.parseFloat(edge) || 0), value)
  }
  const width = read(style.width, [style.paddingLeft, style.paddingRight, style.borderLeftWidth, style.borderRightWidth])
  const height = read(style.height, [style.paddingTop, style.paddingBottom, style.borderTopWidth, style.borderBottomWidth])
  // An inline element has no such size.
  return Number.isFinite(width) && Number.isFinite(height) ? { width, height } : shown
}

function isSize(size: Readonly<{ width: number; height: number }>, width: number, height: number): boolean {
  return Math.abs(size.width - width) < 0.02 && Math.abs(size.height - height) < 0.02
}

/**
 * Measures an item along one axis. An element that has no extent there says nothing: it is most often hidden with all
 * its surroundings, and an item taken for empty would leave its place to others until something measures it again.
 */
export function createAxisMeasurementResolver<State, ID extends StableID>(
  axis: 'vertical' | 'horizontal',
): VirtualMeasurementResolver<State, ID, ExtentUpdate> {
  return ({ element, entry, placement }): ExtentUpdate | null => {
    const value = readLayoutSize(element, entry)[axis === 'vertical' ? 'height' : 'width']
    return Number.isFinite(value) && value > 0
      ? Object.freeze({ index: placement.index, extent: Object.freeze({ kind: 'exact', value }) })
      : null
  }
}
