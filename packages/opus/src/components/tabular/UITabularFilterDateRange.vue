<script setup lang="ts">
import { createDatePeriodRange, createDatePeriodStart } from '@sectile/temporal/calendar'
import { computed } from 'vue'
import { UIRangeCalendar, type CalendarGranularity, type DateValue } from '../temporal/temporal.runtime'

const props = defineProps<{
  /** The column's name, which the calendar is named after. */
  label: string
  /** The lower and upper bound as text, or undefined while a bound is open: `YYYY-MM-DD`, or a year for a numeric column. */
  min?: string | undefined
  max?: string | undefined
  /** What a pick selects; defaults to a day. The upper bound is the last day of the last period picked. */
  granularity?: CalendarGranularity | undefined
  /** The bounds are whole years, as a number column holds them, instead of dates. Only a year granularity has them. */
  years?: boolean | undefined
}>()
const emit = defineEmits<{ range: [range: { min: string | null; max: string | null }] }>()

const pad = (value: number, width: number) => String(value).padStart(width, '0')
const unit = computed(() => props.granularity === undefined || props.granularity === 'day' ? null : props.granularity)
const toDateValue = (text: string | undefined): DateValue | null => {
  if (text === undefined) return null
  if (props.years === true) return /^\d{1,4}$/.test(text) ? { year: Number(text), month: 1, day: 1 } : null
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  return match === null ? null : { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) }
}
const textOf = (value: DateValue) => props.years === true ? String(value.year) : `${pad(value.year, 4)}-${pad(value.month, 2)}-${pad(value.day, 2)}`

// The calendar shows a range once both ends are set; a filter with one open end has no range to draw. A bound is
// kept as written, so the calendar names the period each one falls in.
const range = computed(() => {
  const start = toDateValue(props.min)
  const end = toDateValue(props.max)
  if (start === null || end === null) return null
  return unit.value === null ? { start, end }
    : { start: createDatePeriodStart(start, { unit: unit.value }), end: createDatePeriodStart(end, { unit: unit.value }) }
})

// A period range filters from the first day of its first period to the last day of its last.
function commit(picked: { start: DateValue; end: DateValue } | null | undefined) {
  if (picked == null) return emit('range', { min: null, max: null })
  const bounds = unit.value === null ? picked : createDatePeriodRange(picked, { unit: unit.value })
  emit('range', { min: textOf(bounds.start), max: textOf(bounds.end) })
}
</script>

<template>
  <UIRangeCalendar
    class="opus-tabular-filter-calendar"
    :model-value="range"
    :label="label"
    :granularity="granularity"
    @update:model-value="commit"
  />
</template>
