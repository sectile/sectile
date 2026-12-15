<script setup lang="ts">
import { computed } from 'vue'
import { UIRangeCalendar, type DateValue } from '../temporal/temporal.runtime'

const props = defineProps<{
  /** The column's name, which the calendar is named after. */
  label: string
  /** The lower and upper bound as `YYYY-MM-DD` text, or undefined while a bound is open. */
  min?: string | undefined
  max?: string | undefined
}>()
const emit = defineEmits<{ range: [range: { min: string | null; max: string | null }] }>()

const pad = (value: number, width: number) => String(value).padStart(width, '0')
const toDateValue = (text: string | undefined): DateValue | null => {
  const match = text === undefined ? null : /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  return match === null ? null : { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) }
}
const fromDateValue = (value: DateValue | null | undefined) => value == null ? null : `${pad(value.year, 4)}-${pad(value.month, 2)}-${pad(value.day, 2)}`

// The calendar shows a range once both ends are set; a filter with one open end has no range to draw.
const range = computed(() => {
  const start = toDateValue(props.min)
  const end = toDateValue(props.max)
  return start === null || end === null ? null : { start, end }
})
</script>

<template>
  <UIRangeCalendar
    class="opus-tabular-filter-calendar"
    :model-value="range"
    :label="label"
    @update:model-value="emit('range', { min: fromDateValue($event?.start), max: fromDateValue($event?.end) })"
  />
</template>
