<script setup lang="ts">
import { useMessages } from '../shared/opus.messages'
import { UIDateField, type DateValue } from '../temporal/temporal.runtime'
import { tabularMessages } from './tabular.messages'

defineProps<{
  /** The column's name, which the two bounds are named after. */
  label: string
  /** The lower and upper bound as `YYYY-MM-DD` text, or undefined while a bound is open. */
  min?: string | undefined
  max?: string | undefined
}>()
const emit = defineEmits<{ bound: [end: 'min' | 'max', text: string | null] }>()

const messages = useMessages('tabular', tabularMessages)

const pad = (value: number, width: number) => String(value).padStart(width, '0')
const toDateValue = (text: string | undefined): DateValue | null => {
  const match = text === undefined ? null : /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  return match === null ? null : { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) }
}
const fromDateValue = (value: DateValue | null) => value === null ? null : `${pad(value.year, 4)}-${pad(value.month, 2)}-${pad(value.day, 2)}`
</script>

<template>
  <div class="opus-tabular-filter-dates">
    <UIDateField
      picker clearable size="sm"
      :model-value="toDateValue(min)"
      :label="messages.filterStartDate(label)"
      @update:model-value="emit('bound', 'min', fromDateValue($event as DateValue | null))"
    />
    <UIDateField
      picker clearable size="sm"
      :model-value="toDateValue(max)"
      :label="messages.filterEndDate(label)"
      @update:model-value="emit('bound', 'max', fromDateValue($event as DateValue | null))"
    />
  </div>
</template>

<style>
@layer opus.sectile {
  /* A date bound is a field and a picker button, so the two bounds stack rather than share one row. */
  .opus-tabular-filter-dates {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--opus-space-xs);
  }
}
</style>
