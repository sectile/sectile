<script setup lang="ts">
import { type DateValue, useTemporalDisplay } from '@sectile/opus'
import { ref } from 'vue'
import Example from '../sources/date-field-invalid.vue'

const value = ref<DateValue | null>({ year: 2026, month: 8, day: 22 })

const display = useTemporalDisplay()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:value="value" />
    <template #footer>
      <output>{{ value ? `확정 날짜 ${display.date(value)}` : "확정한 날짜 없음" }}</output>
    </template>
  </InternalExample>
</template>
