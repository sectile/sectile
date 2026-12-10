<script setup lang="ts">

import { ref } from "vue";
const reportingPeriod = ref({
  start: { year: 2026, month: 4, day: 1 },
  end: { year: 2026, month: 4, day: 1 },
})
</script>

<template>
  <UIDateRangeField picker granularity="month" v-model="reportingPeriod" label="보고 기간" />
</template>
