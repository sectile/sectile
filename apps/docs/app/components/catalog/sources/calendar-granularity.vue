<script lang="ts">
export type Unit = 'day' | 'week' | 'month' | 'year'

export const units: { value: Unit; label: string }[] = [
  { value: 'day', label: '일' },
  { value: 'week', label: '주' },
  { value: 'month', label: '월' },
  { value: 'year', label: '연' },
]
</script>

<script setup lang="ts">
import { type DateValue } from '@sectile/opus'

const { unit = 'week' } = defineProps<{ unit?: Unit }>()
const picked = defineModel<DateValue | null>('picked', { default: null })
</script>

<template>
  <UICalendar :key="unit" v-model="picked" :granularity="unit" label="선택 단위별 달력" />
</template>
