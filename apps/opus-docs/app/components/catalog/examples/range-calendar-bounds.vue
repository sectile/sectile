<script setup lang="ts">
import { useTemporalDisplay, type DateValue } from "@connextable/ui";
import { ref } from "vue";
import Example from "../sources/range-calendar-bounds.vue";

const range = ref<{ start: DateValue; end: DateValue } | null>(null);

const display = useTemporalDisplay();
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:range="range" />
    <template #footer>
      <output>{{ range ? `${display.date(range.start)}–${display.date(range.end)}` : "선택한 범위 없음" }}</output>
    </template>
  </PlaygroundExample>
</template>
