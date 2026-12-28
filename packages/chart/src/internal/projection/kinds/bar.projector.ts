import type { StableID } from '@sectile/core'
import { placeBarBody } from '../../definition/bar-planner.js'
import type { ChartBarBodies } from '../../definition/definition.contracts.js'
import type { ChartAxisLayout } from '../../layout/layout.contracts.js'
import { CHART_RECTANGLE_STRIDE } from '../batches.js'
import type { ChartCartesianLayerSource, ChartLayerProjector } from '../layer-projection.js'
import type { ChartRectangleBatch } from '../project.js'
import { measureRanges, projectRanges } from '../ranges.js'

export const barProjector: ChartLayerProjector = {
  measure: measureRanges,
  project(source: ChartCartesianLayerSource<StableID>, { quota }) {
    const { semantics: { barPlacement, barBodies, barSlot }, axes } = source
    const vertical = axes.x.axis.scale === 'categorical'
    return projectRanges(source, quota, {
      hit: vertical ? 'category-x' : 'category-y',
      clips: barPlacement !== undefined,
      place: barBodies === undefined ? undefined : (batch) => placeBars(batch, barBodies, barSlot?.index ?? 0, vertical ? axes.x : axes.y),
    })
  },
}

/** Moves the bars of a batch from their slots to the bodies inside them. Category windows hold whole slots, so no bar is cut. */
function placeBars(batch: ChartRectangleBatch, bodies: ChartBarBodies, slot: number, axis: ChartAxisLayout): ChartRectangleBatch {
  const component = batch.hit === 'category-x' ? 0 : 1
  const { geometryDomain, range } = axis.descriptor
  const direction = range.end - range.start
  const size = Math.abs(direction) / (geometryDomain.maximum - geometryDomain.minimum) / bodies.slots.length
  const [offset, thickness] = placeBarBody(bodies, slot, size)
  // Slots run toward smaller positions on an axis that is drawn upward.
  const shift = direction > 0 ? offset - slot * size : (slot + 1) * size - offset - thickness
  const rectangles = batch.rectangles.slice()
  for (let at = component; at < rectangles.length; at += CHART_RECTANGLE_STRIDE) {
    rectangles[at] = (rectangles[at] as number) + shift
    rectangles[at + 2] = thickness
  }
  return { ...batch, rectangles }
}
