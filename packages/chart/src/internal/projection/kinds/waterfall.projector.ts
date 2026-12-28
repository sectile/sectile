import type { StableID } from '@sectile/core'
import type { ChartCartesianLayerSource, ChartLayerProjector } from '../layer-projection.js'
import { measureRanges, projectRanges } from '../ranges.js'

export const waterfallProjector: ChartLayerProjector = {
  measure: measureRanges,
  project: (source: ChartCartesianLayerSource<StableID>, { quota }) => projectRanges(source, quota, { hit: 'category-x', clips: true }),
}
