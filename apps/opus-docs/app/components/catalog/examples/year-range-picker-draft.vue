<script setup lang="ts">
import { useTemporalDisplay, type DateValue } from "@connextable/ui";
import { ref } from "vue";

const referenceDate = { year: 2026, month: 1, day: 1 };
const range = ref<{ start: DateValue; end: DateValue } | null>(null);
const display = useTemporalDisplay();
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <div>
      <UIDateRangeField picker granularity="year" v-model="range" label="계획 기간" :reference-date="referenceDate" />
    </div>
    <template #footer>
      <output>{{ range ? `확정한 연도 ${display.yearRange(range.start, range.end)}` : "확정한 연도 없음" }}</output>
    </template>
  </PlaygroundExample>
</template>
