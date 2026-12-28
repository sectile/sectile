import { ChartCartesian, ChartLine, ChartNavigation, ChartRenderer, ChartRoot, ChartXAxis, ChartYAxis, createChartComponents } from '@sectile/vue/chart'
import { defineComponent, h, inject, onBeforeUnmount } from 'vue'
import { UIChartBar } from './chart-bar'
import { chartNavigationKey, themedRoot, type ChartSeries, type UIChartComponent } from './chart-root'
import { everyChartPainter } from './painters/every-painter'
import UIChartLegend from './UIChartLegend.vue'
import UIChartPlot from './UIChartPlot.vue'
import UIChartSelectionPreview from './UIChartSelectionPreview.vue'

function renderSeries(series: ChartSeries) {
  const layer = { id: 'series', data: series.data, xAxis: 'x', yAxis: 'y', ...(series.label === undefined ? {} : { label: series.label }) }
  return [
    series.label && h(UIChartLegend, { items: [{ label: series.label, series: layer.id, mark: series.type ?? 'line' }] }),
    h(ChartCartesian, null, () => [
      h(ChartXAxis, { scale: series.type === 'bar' ? 'categorical' : 'linear', ...series.x, id: 'x' }),
      h(ChartYAxis, { scale: 'linear', ...series.y, id: 'y' }),
      series.type === 'bar' ? h(UIChartBar, layer) : h(ChartLine, layer),
    ]),
    h(UIChartPlot, null, () => h(ChartRenderer)),
  ]
}

const everyPart = { painters: everyChartPainter, renderSeries, SelectionPreview: UIChartSelectionPreview }

export const UIChart = /* @__PURE__ */ themedRoot(ChartRoot, everyPart)

export const UIChartNavigation = /* @__PURE__ */ defineComponent({
  name: 'UIChartNavigation',
  inheritAttrs: false,
  props: ChartNavigation['props'],
  setup(props, { attrs, slots }) {
    const navigation = inject(chartNavigationKey, undefined)
    if (navigation) {
      navigation.value = props
      onBeforeUnmount(() => {
        if (navigation.value === props) navigation.value = undefined
      })
    }
    return () => {
      const { axes, ...options } = props
      return h(ChartNavigation, { ...attrs, ...options, ...(axes === undefined ? {} : { axes }) }, slots)
    }
  },
}) as typeof ChartNavigation

const themedSuites = new WeakMap<object, object>()

type UIChartComponents<ID extends string | number> = Readonly<
  Pick<ReturnType<typeof createChartComponents<ID>>, 'Provider'> & {
    Root: UIChartComponent
  }
>

export function createUIChartComponents<ID extends string | number>(
  controller: Parameters<typeof createChartComponents<ID>>[0],
): UIChartComponents<ID> {
  const suite = createChartComponents(controller)
  const cached = themedSuites.get(suite) as UIChartComponents<ID> | undefined
  if (cached) return cached
  // The Vue chart suite rejects a Root rendered under another controller's Provider.
  const themed: UIChartComponents<ID> = Object.freeze({
    Provider: suite.Provider,
    Root: themedRoot(suite.Root as typeof ChartRoot, { ...everyPart, controller }),
  })
  themedSuites.set(suite, themed)
  return themed
}
