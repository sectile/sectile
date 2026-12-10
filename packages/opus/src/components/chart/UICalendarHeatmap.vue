<script setup lang="ts" generic="Datum extends object">
import { parseDateValue } from '@sectile/temporal/date-field'
import { computed } from 'vue'
import { useLabelLanguage } from '../shared/control-labels'
import type { ChartValueField, FieldOf } from './cartesian-series'
import { chartFieldValue, chartNumber, chartTime, type ChartRowsProps, type ChartTooltipSlots } from './chart-data'
import type { ChartTickFormatter } from './chart-renderer'
import UIHeatmapChart from './UIHeatmapChart.vue'

const props = withDefaults(defineProps<Omit<ChartRowsProps<Datum, 'cell'>, 'getId'> & {
  date?: FieldOf<NoInfer<Datum>, Date | number | string>
  value?: ChartValueField<NoInfer<Datum>>
  valueLabel?: string
  weekStartsOn?: 0 | 1
  legend?: boolean
}>(), { tooltip: true, legend: true, weekStartsOn: 1 })
defineSlots<ChartTooltipSlots>()

// Date text goes through the temporal owner's `YYYY-MM-DD` parser; dates and timestamps are UTC instants.
function dayTime(source: unknown) {
  if (typeof source !== 'string') return chartTime(source)
  const parsed = parseDateValue(source)
  return parsed.ok ? new Date(0).setUTCFullYear(parsed.value.year, parsed.value.month - 1, parsed.value.day) : undefined
}

const dayLength = 86_400_000
const weekLength = dayLength * 7
const language = useLabelLanguage()
const weekdays = computed(() => new Intl.DateTimeFormat(language.value, { weekday: 'short', timeZone: 'UTC' }))
const month = computed(() => new Intl.DateTimeFormat(language.value, { month: 'short', timeZone: 'UTC' }))
const date = computed(() => new Intl.DateTimeFormat(language.value, { dateStyle: 'long', timeZone: 'UTC' }))
const dateById = computed(() => new Map(cells.value.map(cell => [cell.id, date.value.format(cell.id)])))
const cells = computed(() => {
  const values = new Map<number, { id: number; week: number; weekday: number; value: number }>()
  for (const row of props.data) {
    const time = dayTime(chartFieldValue(row, props.date ?? 'date'))
    const value = chartFieldValue(row, props.value ?? 'value')
    if (time === undefined || !chartNumber(value)) continue
    const day = Math.floor(time / dayLength) * dayLength
    const weekday = (new Date(day).getUTCDay() - props.weekStartsOn + 7) % 7
    const previous = values.get(day)
    if (previous) previous.value += value
    else values.set(day, { id: day, week: day - weekday * dayLength, weekday, value })
  }
  return [...values.values()].sort((a, b) => a.id - b.id)
})
const weekDomain = computed(() => {
  const first = cells.value.at(0)?.week
  const last = cells.value.at(-1)?.week
  const count = first === undefined || last === undefined ? 0 : (last - first) / weekLength + 1
  const values = first !== undefined && count <= 1_000
    ? Array.from({ length: count }, (_, index) => first + index * weekLength)
    : [...new Set(cells.value.map(cell => cell.week))]
  return { kind: 'categorical' as const, values }
})
const weekdayDomain = { kind: 'categorical', values: [6, 5, 4, 3, 2, 1, 0] } as const
const weekLabels = computed(() => {
  let previous = ''
  return new Map(weekDomain.value.values.map(week => {
    const middle = week + 3 * dayLength
    const key = `${new Date(middle).getUTCFullYear()}-${new Date(middle).getUTCMonth()}`
    const text = key !== previous ? month.value.format(middle) : ''
    previous = key
    return [week, text] as const
  }))
})
const ticks: ChartTickFormatter = (value, axis) => {
  if (typeof value !== 'number') return
  if (axis.id === 'x') return weekLabels.value.get(value) ?? ''
  // January 4, 1970 was a Sunday.
  return weekdays.value.format(Date.UTC(1970, 0, 4 + props.weekStartsOn + value))
}
</script>

<template>
  <UIHeatmapChart :label :data="cells" :x="{ field: 'week', domain: weekDomain, ticks: weekDomain.values.length }"
    :y="{ field: 'weekday', domain: weekdayDomain, ticks: 7 }" value="value" :value-label="valueLabel ?? value"
    :format-tick="ticks" :styles :animate :tooltip :legend>
    <template #tooltip="datum">
      <slot v-if="$slots['tooltip']" name="tooltip" v-bind="{ ...datum, title: dateById.get(Number(datum.id)) ?? datum.title }" />
      <template v-else>
        <strong class="ui-chart-tooltip__title">{{ dateById.get(Number(datum.id)) ?? datum.title }}</strong>
        <div class="ui-chart-tooltip__value"><span>{{ datum.series }}</span><strong>{{ datum.description }}</strong></div>
      </template>
    </template>
  </UIHeatmapChart>
</template>
