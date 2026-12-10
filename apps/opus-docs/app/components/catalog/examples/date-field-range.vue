<script setup lang="ts">
import { type DateValue, useTemporalDisplay } from "@connextable/ui";
import { ref } from "vue";
import Example from "../sources/date-field-range.vue";

const date = ref<DateValue | null>({ year: 2026, month: 8, day: 22 });

const display = useTemporalDisplay();
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:date="date" />
    <template #footer>
      <output>확정한 날짜 {{ date ? display.date(date) : "없음" }}</output>
    </template>
  </PlaygroundExample>
</template>
