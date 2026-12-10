<script setup lang="ts">
import { createDateFieldFormat, type DateValue } from "@connextable/ui";
import { ref } from "vue";

const date = ref<DateValue | null>({ year: 2026, month: 8, day: 22 });
const format = createDateFieldFormat({
  order: ["day", "month", "year"],
  literals: ["", "/", "/", ""],
});
</script>

<template>
  <UIDateField v-model="date" :format="format" label="출발일" />
</template>
