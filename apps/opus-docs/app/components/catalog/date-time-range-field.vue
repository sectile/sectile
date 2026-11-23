<script setup lang="ts">
import { UIDateTimeRangeField, type UIDateTimeRange } from "@connextable/ui";
import { ref } from "vue";

defineProps<{ readonly?: boolean }>();

const range = ref<UIDateTimeRange | null>({
  start: { date: { year: 2026, month: 8, day: 22 }, time: { hour: 9, minute: 0, second: 0, millisecond: 0 } },
  end: { date: { year: 2026, month: 8, day: 22 }, time: { hour: 18, minute: 0, second: 0, millisecond: 0 } },
});
</script>

<template>
  <UIDateTimeRangeField
    v-model="range"
    precision="minute"
    start-label="시작 일시"
    end-label="종료 일시"
    clearable
    :readonly="readonly"
  />
</template>
