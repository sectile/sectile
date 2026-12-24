<script setup lang="ts">
import { type DateValue, useTemporalDisplay } from '@sectile/opus'
import { ref } from 'vue'
import Example from '../sources/date-range-field-scroll.vue'

const stay = ref<{ start: DateValue; end: DateValue } | null>({
  start: { year: 2026, month: 8, day: 29 },
  end: { year: 2026, month: 9, day: 3 },
})

const display = useTemporalDisplay()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:stay="stay" />
    <template #footer>
      <output>{{ stay ? `숙박 기간 ${display.date(stay.start)} ~ ${display.date(stay.end)}` : "확정한 기간 없음" }}</output>
    </template>
  </InternalExample>
</template>
