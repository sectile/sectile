<script setup lang="ts">
import { UIYearRangePicker } from "@connextable/ui";

import { ref } from "vue";
const roadmap = ref({
  start: { year: 2026, month: 1, day: 1 },
  end: { year: 2030, month: 1, day: 1 },
})
</script>

<template>
  <UIYearRangePicker v-model="roadmap" label="계획 기간" portal />
</template>
