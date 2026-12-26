import type { ChartBarBody, ChartBarPlacement } from '@sectile/chart/contract'
import { ChartBar, type ChartBarComponent } from '@sectile/vue/chart'
import { computed, defineComponent, h, inject, type Component, type PropType } from 'vue'
import { chartBarBody, chartMarkStyle, chartStylesKey } from './chart.style'
import type { ChartID } from './chart-data'

/** A bar layer whose bars the chart places as they are painted, so a pointer finds the bar it is on. */
export const UIChartBar: ChartBarComponent = defineComponent({
  name: 'UIChartBar',
  inheritAttrs: false,
  props: {
    id: { type: [String, Number] as PropType<ChartID>, required: true },
    placement: { type: [String, Object] as PropType<ChartBarPlacement>, default: undefined },
    body: { type: Object as PropType<ChartBarBody>, default: undefined },
  },
  setup(props, { attrs }) {
    const styles = inject(chartStylesKey, undefined)
    const body = computed<ChartBarBody>(previous => {
      if (props.body) return props.body
      const options = styles?.value.options
      // The bars of one stack are equally thick, so a stack takes the width of the whole chart.
      const next = chartBarBody(typeof props.placement === 'object' ? options?.bar : chartMarkStyle(options, 'bar', props.id))
      return previous && previous.ratio === next.ratio && previous.maximum === next.maximum && previous.gap === next.gap ? previous : next
    })
    return () => h(ChartBar as unknown as Component, { ...attrs, id: props.id, placement: props.placement, body: body.value })
  },
}) as unknown as ChartBarComponent
