<script setup lang="ts" generic="Datum extends object">
import { ChartRadial } from '@sectile/vue/chart'
import { computed } from 'vue'
import { chartSeriesColor, chartSeriesCount, retainChartColorSlots } from './chart.style'
import type { ChartCategoryField, ChartValueField } from './cartesian-series'
import { chartCategory, chartFieldValue, useChartRowLabel, useChartRows, type ChartID, type ChartRowsProps, type ChartTooltipSlots } from './chart-data'
import { useChartFormats } from './chart-format'
import { UIChartPie } from './chart-pie'
import type { ChartPainters } from './chart-painter'
import { paintArcs } from './painters/arcs'
import UIChartCenter from './UIChartCenter.vue'
import UIChartLegend from './UIChartLegend.vue'
import UIDataChartFrame from './UIDataChartFrame.vue'

const painters: ChartPainters = { marks: { arc: paintArcs }, guides: [] }
const props = withDefaults(defineProps<ChartRowsProps<Datum, 'slice'> & {
  category?: ChartCategoryField<NoInfer<Datum>>
  value?: ChartValueField<NoInfer<Datum>>
  innerRadius?: number
  outerRadius?: number
  legend?: boolean
  center?: { label: string; value?: string | number }
}>(), { legend: true, tooltip: false })
defineSlots<ChartTooltipSlots>()
const formats = useChartFormats()
const rowLabel = useChartRowLabel()

const { rows, datumLabel } = useChartRows(props, row => {
  const category = chartFieldValue(row, props.category ?? 'label')
  const value = chartFieldValue(row, props.value ?? 'value')
  // A row without a value is absent. Negative or non-finite values and invalid radii reach the chart owner,
  // which rejects the definition through the chart's `error` event instead of hiding the row.
  if (chartCategory(category) && typeof value === 'number') return { label: String(category), value }
  return undefined
}, datum => rowLabel(datum.label, datum.value))
const total = computed(() => rows.value.reduce((sum, row) => sum + row.value, 0))

// Slice colors follow each row, so rows that join or leave do not repaint the others.
const slots = new Map<ChartID, number>()
const colorSlots = computed(() => {
  const previous = new Map(slots)
  const current = new Map(retainChartColorSlots(slots, rows.value.map(row => row.id)))
  // Slices that just left keep their color while their exit animation closes them.
  const leaving = [...previous].filter(([id]) => !current.has(id))
  return { current, painted: leaving.length ? new Map([...leaving, ...current]) : current }
})
const styles = computed(() => {
  if (props.styles?.slice?.fill) return props.styles
  const count = props.styles?.palette?.length || chartSeriesCount
  const byID = new Map(props.styles?.byID)
  for (const [id, slot] of colorSlots.value.painted) {
    const own = byID.get(id)
    if (!own?.slice?.fill) byID.set(id, { ...own, slice: { ...own?.slice, fill: `var(${chartSeriesColor(slot, count)})` } })
  }
  return { ...props.styles, byID }
})
const items = computed(() => rows.value.map(({ id, label, value }) => ({ id, label, mark: 'slice' as const, series: 'slices',
  colorIndex: colorSlots.value.current.get(id)!, value: formats.value.number('percent').format(total.value > 0 ? value / total.value : 0) })))
const outer = computed(() => props.outerRadius ?? 1)
const inner = computed(() => props.innerRadius ?? 0)
</script>

<template>
  <UIDataChartFrame :painters :label :datum-label="datumLabel" :styles :animate :tooltip>
    <UIChartLegend v-if="legend" :items />
    <ChartRadial><UIChartPie id="slices" :data="rows" :inner-radius="inner" :outer-radius="outer" label-field="label" value-field="value" /></ChartRadial>
    <template v-if="center && inner" #overlay>
      <UIChartCenter :label="center.label" :value="center.value ?? total" />
    </template>
    <template v-if="$slots['tooltip']" #tooltip="datum"><slot name="tooltip" v-bind="datum" /></template>
  </UIDataChartFrame>
</template>
