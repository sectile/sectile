<script setup lang="ts" generic="Datum extends object">
import type { ChartHeatmapReduction } from '@sectile/chart/contract'
import { CHART_CELL_STRIDE, type ChartProjection } from '@sectile/chart/projection'
import { ChartCartesian, ChartHeatmap, ChartXAxis, ChartYAxis } from '@sectile/vue/chart'
import { computed } from 'vue'
import { useMessages } from '../shared/opus.messages'
import type { ChartValueField } from './cartesian-series'
import { chartMessages } from './chart.messages'
import { chartCategory, chartFieldValue, chartNumber, useChartRowLabel, useChartRows, type ChartFieldAxis, type ChartID, type ChartRowsProps, type ChartTooltipSlots } from './chart-data'
import type { ChartPainters, ChartTickFormatter } from './chart-painter'
import { paintCells } from './painters/cells'
import { plotGuides } from './painters/plot-guides'
import UIChartScaleLegend from './UIChartScaleLegend.vue'
import UIDataChartFrame from './UIDataChartFrame.vue'

const painters: ChartPainters = { marks: { cell: paintCells }, guides: [plotGuides] }
const props = withDefaults(defineProps<ChartRowsProps<Datum, 'cell'> & {
  x?: ChartFieldAxis<NoInfer<Datum>, ChartID>
  y?: ChartFieldAxis<NoInfer<Datum>, ChartID>
  value?: ChartValueField<NoInfer<Datum>>
  valueLabel?: string | undefined
  reduction?: ChartHeatmapReduction
  legend?: boolean
  formatTick?: ChartTickFormatter
}>(), { legend: true, tooltip: false })
defineSlots<ChartTooltipSlots>()

const messages = useMessages('chart', chartMessages)
const rowLabel = useChartRowLabel()
const seriesLabel = computed(() => props.valueLabel ?? props.value ?? messages.value.value)
const { rows, datumLabel } = useChartRows(props, row => {
  const x = chartFieldValue(row, props.x?.field ?? 'x')
  const y = chartFieldValue(row, props.y?.field ?? 'y')
  const value = chartFieldValue(row, props.value ?? 'value')
  if (chartCategory(x) && chartCategory(y) && chartNumber(value)) return { x, y, value }
  return undefined
}, ({ x, y, value }) => rowLabel(x, y, value))
const orderedRows = computed(() => ({ kind: 'categorical' as const, values: [...new Set(rows.value.map(row => row.y))].reverse() }))
const values = computed(() => new Map<ChartID, number>(rows.value.map(row => [row.id, row.value])))
const ranges = new WeakMap<ChartProjection, { minimum: number; maximum: number }>()
/** What the legend tells while nothing is drawn, as on the server or in a closed dialog. Reduced cells have no value then. */
const undrawn = computed(() => {
  let minimum = Infinity
  let maximum = -Infinity
  if (!props.reduction) for (const { value } of rows.value) {
    minimum = Math.min(minimum, value)
    maximum = Math.max(maximum, value)
  }
  return minimum === Infinity ? { minimum: 0, maximum: 0 } : { minimum, maximum }
})
function range(projection: ChartProjection | null) {
  if (!projection?.batches.some(batch => batch.type === 'cell' && batch.identityIndices.length)) return undrawn.value
  const cached = ranges.get(projection)
  if (cached) return cached
  let minimum = Infinity
  let maximum = -Infinity
  for (const batch of projection.batches) {
    if (batch.type !== 'cell') continue
    for (let index = 0; index < batch.identityIndices.length; index++) {
      // Drawn cells keep single precision. The row has the value itself; a reduced cell has only its drawn digits.
      const id = props.reduction ? undefined : projection.identities[batch.identityIndices[index]!]
      const value = (id === undefined ? undefined : values.value.get(id))
        ?? Number(batch.cells[index * CHART_CELL_STRIDE + 4]!.toPrecision(7))
      minimum = Math.min(minimum, value)
      maximum = Math.max(maximum, value)
    }
  }
  const result = { minimum, maximum }
  ranges.set(projection, result)
  return result
}
</script>

<template>
  <UIDataChartFrame :painters :label :datum-label="datumLabel" :styles :animate :tooltip :format-tick="formatTick" grid="none">
    <template #default="{ projection }">
      <ChartCartesian>
        <ChartXAxis scale="categorical" v-bind="x" id="x" field="x" />
        <ChartYAxis scale="categorical" :domain="orderedRows" v-bind="y" id="y" field="y" />
        <ChartHeatmap id="cells" :data="rows" x-axis="x" y-axis="y" value-field="value" :label="seriesLabel"
          :projection="reduction ? { kind: 'aggregate', reduction } : 'raw'" />
      </ChartCartesian>
      <UIChartScaleLegend v-if="legend && rows.length" :label="seriesLabel" v-bind="range(projection)" series="cells" />
    </template>
    <template v-if="$slots['tooltip']" #tooltip="datum"><slot name="tooltip" v-bind="datum" /></template>
  </UIDataChartFrame>
</template>
