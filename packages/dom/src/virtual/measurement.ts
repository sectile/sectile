import type { StableID } from '@sectile/core'
import type { VirtualMeasurementResolver } from './virtual.contracts.js'
import type { ExtentUpdate } from '@sectile/virtual/extent-index'

/**
 * Measures an item along one axis. An element that has no extent there says nothing: it is most often hidden with all
 * its surroundings, and an item taken for empty would leave its place to others until something measures it again.
 */
export function createAxisMeasurementResolver<State, ID extends StableID>(
  axis: 'vertical' | 'horizontal',
): VirtualMeasurementResolver<State, ID, ExtentUpdate> {
  return ({ element, placement }): ExtentUpdate | null => {
    const bounds = element.getBoundingClientRect()
    const value = axis === 'vertical' ? bounds.height : bounds.width
    return Number.isFinite(value) && value > 0
      ? Object.freeze({ index: placement.index, extent: Object.freeze({ kind: 'exact', value }) })
      : null
  }
}
