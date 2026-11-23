<script setup lang="ts">
import { UIMonthRangePicker } from "@connextable/ui";

import { ref } from "vue";
const reportingPeriod = ref({
  start: { year: 2026, month: 11, day: 1 },
  end: { year: 2027, month: 2, day: 1 },
})
</script>

<template>
  <UIMonthRangePicker v-model="reportingPeriod" label="보고 기간" clearable />
</template>
