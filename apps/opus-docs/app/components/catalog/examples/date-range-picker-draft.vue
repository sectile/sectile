<script setup lang="ts">
import { useTemporalDisplay, type DateValue } from "@connextable/ui";
import { ref } from "vue";
import Example from "../sources/date-range-picker-draft.vue";

const display = useTemporalDisplay();

const range = ref<{ start: DateValue; end: DateValue } | null>(null);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:range="range" />
    <template #footer>
      <output>{{ range ? `확정 날짜 ${display.date(range.start)}–${display.date(range.end)}` : "확정한 범위 없음" }}</output>
    </template>
  </PlaygroundExample>
</template>
