<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/date-time-range-field-draft.vue";

const range = ref({ start: { date: { year: 2026, month: 8, day: 22 }, time: { hour: 9, minute: 0, second: 0, millisecond: 0 } }, end: { date: { year: 2026, month: 8, day: 22 }, time: { hour: 18, minute: 0, second: 0, millisecond: 0 } } });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:range="range" />
    <template #footer>
      <output>{{ range ? "확정한 범위가 있습니다." : "확정한 범위 없음" }}</output>
    </template>
  </PlaygroundExample>
</template>
