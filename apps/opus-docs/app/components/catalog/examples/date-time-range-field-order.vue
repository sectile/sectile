<script setup lang="ts">
import { useTemporalDisplay } from "@connextable/ui";
import { ref } from "vue";
import Example from "../sources/date-time-range-field-order.vue";

const range = ref({ start: { date: { year: 2026, month: 8, day: 22 }, time: { hour: 9, minute: 0, second: 0, millisecond: 0 } }, end: { date: { year: 2026, month: 8, day: 22 }, time: { hour: 18, minute: 0, second: 0, millisecond: 0 } } });

const display = useTemporalDisplay();
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:range="range" />
    <template #footer>
      <output>{{ range ? `확정 시간 ${display.dateTime(range.start)}–${display.dateTime(range.end)}` : "확정한 범위 없음" }}</output>
    </template>
  </PlaygroundExample>
</template>
