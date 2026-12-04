<script setup lang="ts">
import { type DateValue } from "@connextable/ui";

const date = defineModel<DateValue | null>("date", { default: () => ({ year: 2026, month: 8, day: 22 }) });

const min = { year: 2026, month: 8, day: 1 };

const max = { year: 2026, month: 8, day: 31 };
</script>

<template>
  <UIDateField label="8월 접수일" v-model="date" :min="min" :max="max" picker />
</template>
