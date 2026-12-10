<script setup lang="ts">
import { useTemporalDisplay, type DateValue, type TimeValue } from "@connextable/ui";
import { ref } from "vue";
import Example from "../sources/calendar-with-time.vue";

const date = ref<DateValue | null>({ year: 2026, month: 8, day: 22 });

const time = ref<TimeValue | null>(null);

const display = useTemporalDisplay();
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:date="date" v-model:time="time" />
    <template #footer>
      <output>{{ date ? display.date(date) : '날짜 미선택' }} {{ time ? display.time(time) : '시간 미선택' }}</output>
    </template>
  </PlaygroundExample>
</template>
