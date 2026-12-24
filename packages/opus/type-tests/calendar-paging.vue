<script setup lang="ts">
import { ref } from 'vue'
import { Calendar, RangeCalendar, type CalendarGranularity, type DateValue } from '@sectile/opus/temporal'

const day = ref<DateValue | null>(null)
const granularity = ref<CalendarGranularity>('week')
</script>

<template>
  <Calendar v-model="day" paging="scroll" />
  <Calendar v-model="day" granularity="day" paging="scroll" :min="{ year: 2026, month: 1, day: 1 }" />
  <Calendar :granularity="granularity" />
  <Calendar granularity="month" paging="page" />
  <RangeCalendar paging="scroll" />
  <!-- @vue-expect-error Only days scroll. -->
  <Calendar granularity="month" paging="scroll" />
  <!-- @vue-expect-error Only days scroll. -->
  <RangeCalendar granularity="week" paging="scroll" />
  <!-- @vue-expect-error There are two ways. -->
  <Calendar paging="slide" />
</template>
