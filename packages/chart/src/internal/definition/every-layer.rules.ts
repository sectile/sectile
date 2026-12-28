import { bandLayerRules } from './kinds/band.rules.js'
import { barLayerRules } from './kinds/bar.rules.js'
import { boxLayerRules } from './kinds/box.rules.js'
import { candlestickLayerRules } from './kinds/candlestick.rules.js'
import { heatmapLayerRules } from './kinds/heatmap.rules.js'
import { intervalLayerRules } from './kinds/interval.rules.js'
import { lineLayerRules } from './kinds/line.rules.js'
import { pieLayerRules } from './kinds/pie.rules.js'
import { scatterLayerRules } from './kinds/scatter.rules.js'
import { waterfallLayerRules } from './kinds/waterfall.rules.js'
import type { ChartLayerRuleSet } from './layer-rules.js'

/** The rules of all kinds, for the owners that take a definition without being told what is in it. */
export const everyLayerRules: Required<ChartLayerRuleSet> = {
  line: lineLayerRules,
  scatter: scatterLayerRules,
  band: bandLayerRules,
  bar: barLayerRules,
  interval: intervalLayerRules,
  box: boxLayerRules,
  candlestick: candlestickLayerRules,
  waterfall: waterfallLayerRules,
  heatmap: heatmapLayerRules,
  pie: pieLayerRules,
  donut: pieLayerRules,
}
