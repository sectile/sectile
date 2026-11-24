<script setup lang="ts">
import { type DateValue } from "@connextable/ui";
import { ref } from "vue";

defineProps<{ readonly?: boolean }>();

const reportingPeriod = ref<{ start: DateValue; end: DateValue } | null>({
  start: { year: 2026, month: 4, day: 1 },
  end: { year: 2026, month: 9, day: 1 },
});
</script>

<template>
  <UIMonthRangePicker v-model="reportingPeriod" clearable :readonly="readonly" />
</template>
