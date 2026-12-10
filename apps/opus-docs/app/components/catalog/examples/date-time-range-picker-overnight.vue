<script setup lang="ts">
import { type DateTimeRange } from "@connextable/ui";
import { ref } from "vue";

const range = ref<DateTimeRange | null>({
  start: {
    date: { year: 2026, month: 8, day: 22 },
    time: { hour: 23, minute: 30, second: 0, millisecond: 0 },
  },
  end: {
    date: { year: 2026, month: 8, day: 23 },
    time: { hour: 1, minute: 15, second: 0, millisecond: 0 },
  },
});
</script>

<template>
  <UIDateTimeRangeField picker v-model="range" label="서버 정기 점검" />
</template>
