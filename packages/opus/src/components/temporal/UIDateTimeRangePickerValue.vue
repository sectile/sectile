<script setup lang="ts">
import { formatDateTimeValue, type DateTimeRange, type DateTimeValue } from '@sectile/temporal/date-time-field'
import PickerRangeValue from './PickerRangeValue.vue'
import { useMessages } from '../shared/opus.messages'
import { useTemporalDisplay } from './temporal-display'
import { temporalMessages } from './temporal.messages'

const { value, layout = 'inline', placeholder, format, startPlaceholder, endPlaceholder } = defineProps<{
  value: DateTimeRange | null
  layout?: 'inline' | 'stacked' | undefined
  placeholder?: string | undefined
  startPlaceholder?: string | undefined
  endPlaceholder?: string | undefined
  format?: ((dateTime: DateTimeValue) => string) | undefined
}>()

const display = useTemporalDisplay()
const messages = useMessages('temporal', temporalMessages)

function endpoint(value: DateTimeValue) {
  return { datetime: formatDateTimeValue(value), label: format?.(value) ?? display.dateTime(value) }
}
</script>

<template>
  <PickerRangeValue
    class="opus-date-time-range-value"
    :layout="layout"
    :start="value ? endpoint(value.start) : undefined"
    :end="value ? endpoint(value.end) : undefined"
    :start-placeholder="startPlaceholder ?? messages.startDateTime"
    :end-placeholder="endPlaceholder ?? messages.endDateTime"
    :placeholder="placeholder"
  />
</template>
