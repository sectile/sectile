<script setup lang="ts">
import { type DateValue } from "@connextable/ui";
import { ref } from "vue";

const graduationYear = ref<DateValue | null>({ year: 2028, month: 1, day: 1 });
const min = { year: 2025, month: 1, day: 1 };
const max = { year: 2030, month: 12, day: 31 };
</script>

<template>
  <UIDateField picker granularity="year" v-model="graduationYear" :min="min" :max="max" label="졸업 연도" />
</template>
