import { bandProjector } from './kinds/band.projector.js'
import { barProjector } from './kinds/bar.projector.js'
import { boxProjector } from './kinds/box.projector.js'
import { candlestickProjector } from './kinds/candlestick.projector.js'
import { heatmapProjector } from './kinds/heatmap.projector.js'
import { intervalProjector } from './kinds/interval.projector.js'
import { lineProjector } from './kinds/line.projector.js'
import { pieProjector } from './kinds/pie.projector.js'
import { scatterProjector } from './kinds/scatter.projector.js'
import { waterfallProjector } from './kinds/waterfall.projector.js'
import type { ChartLayerProjectorSet } from './layer-projection.js'

/** The projectors of all kinds, for the owners that take a definition without being told what is in it. */
export const everyLayerProjector: Required<ChartLayerProjectorSet> = {
  line: lineProjector,
  band: bandProjector,
  scatter: scatterProjector,
  bar: barProjector,
  interval: intervalProjector,
  waterfall: waterfallProjector,
  box: boxProjector,
  candlestick: candlestickProjector,
  heatmap: heatmapProjector,
  pie: pieProjector,
  donut: pieProjector,
}
