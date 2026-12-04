<script setup lang="ts">
import { useTemporalDisplay } from "@connextable/ui";
import { ref } from "vue";
import Example from "../sources/time-range-field-order.vue";

const range = ref({ start: { hour: 9, minute: 30, second: 0, millisecond: 0 }, end: { hour: 17, minute: 45, second: 0, millisecond: 0 } });

const display = useTemporalDisplay();
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:range="range" />
    <template #footer>
      <output>{{ range ? `확정 시간 ${display.time(range.start)}–${display.time(range.end)}` : "확정한 범위 없음" }}</output>
    </template>
  </PlaygroundExample>
</template>
