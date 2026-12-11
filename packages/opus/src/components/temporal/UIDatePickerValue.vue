<script setup lang="ts">
import type { DateValue } from '@sectile/temporal/date-field'
import { computed } from 'vue'
import { useMessages } from '../shared/opus.messages'
import { useCalendarValue, type CalendarGranularity } from './calendar-value'
import { temporalMessages } from './temporal.messages'

const { value, granularity = 'day', placeholder } = defineProps<{
  value: DateValue | null
  granularity?: CalendarGranularity
  placeholder?: string
}>()

const messages = useMessages('temporal', temporalMessages)
const format = useCalendarValue()
const selected = computed(() => value ? format(value, granularity) : undefined)
</script>

<template>
  <span class="opus-picker-value" role="status">
    <time v-if="selected" :datetime="selected.datetime">{{ selected.label }}</time>
    <span v-else class="opus-picker-value__placeholder">{{ placeholder ?? messages.datePlaceholder }}</span>
  </span>
</template>

<style scoped>
.opus-picker-value {
  display: grid;
  min-inline-size: 0;
  min-block-size: var(--opus-inset-size);
  align-items: center;
  padding-inline: var(--opus-space-xs);
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.opus-picker-value__placeholder { color: var(--opus-color-placeholder); }
</style>
