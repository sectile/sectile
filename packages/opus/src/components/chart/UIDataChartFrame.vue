<script lang="ts">
import { ChartRoot } from '@sectile/vue/chart'
import { themedRoot } from './chart-root'

const DataChartRoot = /* @__PURE__ */ themedRoot(ChartRoot)
</script>

<script setup lang="ts">
import { computed, provide } from 'vue'
import { ChartSurface, type ChartRootSlotProps } from '@sectile/vue/chart'
import type { ChartAppearanceProps } from './chart-root'
import { chartPaintersKey, type ChartPainters } from './chart-painter'
import { chartTooltipDetailsKey, type ChartID, type ChartTooltipSlots } from './chart-data'
import type { ChartTooltipDetailsGetter } from './chart-tooltip'
import UIChartPlot from './UIChartPlot.vue'

const props = withDefaults(defineProps<Pick<ChartAppearanceProps, 'styles' | 'animate' | 'grid' | 'formatTick' | 'tooltip' | 'tooltipGroup'> & {
  /** What this kind of chart draws, so that it leaves out the code of the others. */
  painters: ChartPainters
  label: string
  datumLabel?: (id: ChartID) => string
  tooltipDetails?: ChartTooltipDetailsGetter
  adjoiningBars?: boolean
  kind?: 'distribution' | 'band' | 'interval' | 'radar' | 'hierarchy' | 'sankey' | 'waterfall'
}>(), { tooltip: false })
defineSlots<ChartTooltipSlots & { default?(scope: ChartRootSlotProps): unknown; overlay?(): unknown }>()
const dom = computed(() => ({
  accessibilityLabel: props.label,
  ...(props.datumLabel === undefined ? {} : { getAccessibleDatumLabel: props.datumLabel }),
}))
provide(chartTooltipDetailsKey, id => props.tooltipDetails?.(id))
provide(chartPaintersKey, props.painters)
</script>

<template>
  <DataChartRoot :dom :styles :animate :grid :format-tick="formatTick" :tooltip :tooltip-group="tooltipGroup"
    :data-opus-chart-kind="kind">
    <template #default="scope">
      <slot v-bind="scope" />
      <UIChartPlot :data-opus-chart-adjoining-bars="adjoiningBars ? '' : undefined">
        <ChartSurface />
        <slot name="overlay" />
      </UIChartPlot>
    </template>
    <template v-if="$slots['tooltip']" #tooltip="datum"><slot name="tooltip" v-bind="datum" /></template>
  </DataChartRoot>
</template>
