<script setup lang="ts">
import { type DateValue } from '@sectile/opus'

const { picker = true } = defineProps<{ picker?: boolean }>()

const period = defineModel<{ start: DateValue; end: DateValue } | null>('period', {
  default: () => ({ start: { year: 2026, month: 8, day: 22 }, end: { year: 2026, month: 8, day: 25 } }),
})
</script>

<template>
  <UIDateRangeField v-model="period" :picker />
</template>
