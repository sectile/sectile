<script setup lang="ts">
import { type DateValue, useTemporalDisplay } from "@connextable/ui";
import { ref } from "vue";

const date = ref<DateValue | null>({ year: 2026, month: 8, day: 22 });
const min = { year: 2026, month: 8, day: 1 };
const max = { year: 2026, month: 8, day: 31 };
const display = useTemporalDisplay();
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <div>
      <label>8월 접수일 <UIDateField v-model="date" :min="min" :max="max" picker /></label>
    </div>
    <template #footer>
      <output>확정한 날짜 {{ date ? display.date(date) : "없음" }}</output>
    </template>
  </PlaygroundExample>
</template>
