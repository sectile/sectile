<script setup lang="ts">
import { type DateValue, useTemporalDisplay } from '@sectile/opus'
import { ref } from 'vue'
import Example from '../sources/date-range-field-picker.vue'

const picker = ref(true)

const period = ref<{ start: DateValue; end: DateValue } | null>({
  start: { year: 2026, month: 8, day: 22 },
  end: { year: 2026, month: 8, day: 25 },
})

const display = useTemporalDisplay()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="picker" size="sm" variant="outline" label="달력 선택" />
    </template>
    <Example v-model:period="period" :picker />
    <template #footer>
      <output>{{ period ? `확정 기간 ${display.date(period.start)} ~ ${display.date(period.end)}` : "확정한 기간 없음" }}</output>
    </template>
  </InternalExample>
</template>
