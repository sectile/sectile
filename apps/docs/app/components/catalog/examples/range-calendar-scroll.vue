<script setup lang="ts">
import { useTemporalDisplay, type DateValue } from '@sectile/opus'
import { ref } from 'vue'
import Example from '../sources/range-calendar-scroll.vue'

const stay = ref<{ start: DateValue; end: DateValue } | null>(null)

const display = useTemporalDisplay()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:stay="stay" />
    <template #footer>
      <output>{{ stay ? `${display.date(stay.start)}–${display.date(stay.end)}` : "선택한 범위 없음" }}</output>
    </template>
  </InternalExample>
</template>
