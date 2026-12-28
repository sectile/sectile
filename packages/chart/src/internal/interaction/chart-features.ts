import { bandLayerRules } from '../definition/kinds/band.rules.js'
import { barLayerRules } from '../definition/kinds/bar.rules.js'
import { boxLayerRules } from '../definition/kinds/box.rules.js'
import { candlestickLayerRules } from '../definition/kinds/candlestick.rules.js'
import { heatmapLayerRules } from '../definition/kinds/heatmap.rules.js'
import { intervalLayerRules } from '../definition/kinds/interval.rules.js'
import { lineLayerRules } from '../definition/kinds/line.rules.js'
import { pieLayerRules } from '../definition/kinds/pie.rules.js'
import { scatterLayerRules } from '../definition/kinds/scatter.rules.js'
import { waterfallLayerRules } from '../definition/kinds/waterfall.rules.js'
import type { ChartLayerRuleSet } from '../definition/layer-rules.js'
import { bandProjector } from '../projection/kinds/band.projector.js'
import { barProjector } from '../projection/kinds/bar.projector.js'
import { boxProjector } from '../projection/kinds/box.projector.js'
import { candlestickProjector } from '../projection/kinds/candlestick.projector.js'
import { heatmapProjector } from '../projection/kinds/heatmap.projector.js'
import { intervalProjector } from '../projection/kinds/interval.projector.js'
import { lineProjector } from '../projection/kinds/line.projector.js'
import { pieProjector } from '../projection/kinds/pie.projector.js'
import { scatterProjector } from '../projection/kinds/scatter.projector.js'
import { waterfallProjector } from '../projection/kinds/waterfall.projector.js'
import type { ChartLayerProjectorSet } from '../projection/layer-projection.js'
import { reduceChartViewEvent } from './interaction.state.js'
import { reconcileChartAxisViewState, tryCreateChartAxisViewState } from './interaction.view.js'

declare const chartFeature: unique symbol

/** Something a chart can do, such as showing layers of one kind. A chart carries the code of the features it is given and no other. */
export interface ChartFeature {
  readonly [chartFeature]: true
}

/** Everything a chart can do with its layers and its axes. */
export interface ChartAbilities {
  readonly rules: ChartLayerRuleSet
  readonly projectors: ChartLayerProjectorSet
  readonly view: ChartViewRules | null
}

/** How the visible part of the axes starts, follows new data and moves. */
export interface ChartViewRules {
  readonly create: typeof tryCreateChartAxisViewState
  readonly reconcile: typeof reconcileChartAxisViewState
  readonly reduce: typeof reduceChartViewEvent
}

export const chartViewRules: ChartViewRules = {
  create: tryCreateChartAxisViewState,
  reconcile: reconcileChartAxisViewState,
  reduce: reduceChartViewEvent,
}

/** Abilities as a feature. The type hides them, since how a chart does its work is not for the page that composes it. */
function feature(abilities: Partial<ChartAbilities>): ChartFeature {
  return Object.freeze(abilities) as unknown as ChartFeature
}

/** Shows line layers. */
export const chartLineFeature: ChartFeature = /* @__PURE__ */ feature({ rules: { line: lineLayerRules }, projectors: { line: lineProjector } })

/** Shows band layers, the filled area between two lines. */
export const chartBandFeature: ChartFeature = /* @__PURE__ */ feature({ rules: { band: bandLayerRules }, projectors: { band: bandProjector } })

/** Shows scatter layers. */
export const chartScatterFeature: ChartFeature = /* @__PURE__ */ feature({ rules: { scatter: scatterLayerRules }, projectors: { scatter: scatterProjector } })

/** Shows bar layers. */
export const chartBarFeature: ChartFeature = /* @__PURE__ */ feature({ rules: { bar: barLayerRules }, projectors: { bar: barProjector } })

/** Shows interval layers. */
export const chartIntervalFeature: ChartFeature = /* @__PURE__ */ feature({ rules: { interval: intervalLayerRules }, projectors: { interval: intervalProjector } })

/** Shows waterfall layers. */
export const chartWaterfallFeature: ChartFeature = /* @__PURE__ */ feature({ rules: { waterfall: waterfallLayerRules }, projectors: { waterfall: waterfallProjector } })

/** Shows box layers. */
export const chartBoxFeature: ChartFeature = /* @__PURE__ */ feature({ rules: { box: boxLayerRules }, projectors: { box: boxProjector } })

/** Shows candlestick layers. */
export const chartCandlestickFeature: ChartFeature = /* @__PURE__ */ feature({ rules: { candlestick: candlestickLayerRules }, projectors: { candlestick: candlestickProjector } })

/** Shows heatmap layers. */
export const chartHeatmapFeature: ChartFeature = /* @__PURE__ */ feature({ rules: { heatmap: heatmapLayerRules }, projectors: { heatmap: heatmapProjector } })

/** Shows pie and donut layers. */
export const chartPieFeature: ChartFeature = /* @__PURE__ */ feature({ rules: { pie: pieLayerRules, donut: pieLayerRules }, projectors: { pie: pieProjector, donut: pieProjector } })

/** Shows a part of an axis and moves it. A chart with view capabilities requires it. */
export const chartViewFeature: ChartFeature = /* @__PURE__ */ feature({ view: chartViewRules })

/** Adds features to what a chart can do, or gives null where one of them is not a feature. */
export function withFeatures(abilities: ChartAbilities, features: readonly ChartFeature[]): ChartAbilities | null {
  if (!Array.isArray(features)) return null
  let result = abilities
  for (const added of features as readonly (Partial<ChartAbilities> | null | undefined)[]) {
    if (added === null || typeof added !== 'object') return null
    if (includes(result, added)) continue
    result = {
      rules: { ...result.rules, ...added.rules },
      projectors: { ...result.projectors, ...added.projectors },
      view: result.view ?? added.view ?? null,
    }
  }
  return result
}

function includes({ rules, view }: ChartAbilities, added: Partial<ChartAbilities>): boolean {
  return (added.view == null || view !== null) && Object.keys(added.rules ?? {}).every((kind) => Object.hasOwn(rules, kind))
}
