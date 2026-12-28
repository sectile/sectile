<script setup lang="ts">
import { ref } from 'vue'

const range = ref({ start: { year: 2026, month: 8, day: 22 }, end: { year: 2026, month: 8, day: 25 } })

const formats = {
  date: { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' },
  yearMonth: { year: 'numeric', month: '2-digit' },
} as const

const { showWeekday = false } = defineProps<{ showWeekday?: boolean }>()
</script>

<template>
  <UITemporalProvider :formats="showWeekday ? formats : undefined">
    <UIDateRangeField picker v-model="range" input-layout="summary" label="표기 예제의 날짜 범위" />
  </UITemporalProvider>
</template>
