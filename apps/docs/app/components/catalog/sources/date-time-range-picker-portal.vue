<script setup lang="ts">
import { type DateTimeRange } from '@sectile/opus'
import { ref } from 'vue'

const { portal = true } = defineProps<{ portal?: boolean }>()

const range = ref<DateTimeRange | null>({
  start: {
    date: { year: 2026, month: 8, day: 22 },
    time: { hour: 9, minute: 30, second: 0, millisecond: 0 },
  },
  end: {
    date: { year: 2026, month: 8, day: 25 },
    time: { hour: 17, minute: 30, second: 0, millisecond: 0 },
  },
})
</script>

<template>
  <UIDateTimeRangeField picker v-model="range" label="방문 일정" :portal />
</template>
