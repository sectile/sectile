<script setup lang="ts">
import { useTemporalDisplay } from "@connextable/ui";
import { ref } from "vue";
import Example from "../sources/date-range-field-order.vue";

const range = ref({ start: { year: 2026, month: 8, day: 22 }, end: { year: 2026, month: 8, day: 25 } });

const display = useTemporalDisplay();
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:range="range" />
    <template #footer>
      <output>{{ range ? `확정 기간 ${display.date(range.start)}–${display.date(range.end)}` : "확정한 범위 없음" }}</output>
    </template>
  </PlaygroundExample>
</template>
