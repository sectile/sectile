<script setup lang="ts">
import { UIYearPicker, type UIDateValue } from "@connextable/ui";
import { ref } from "vue";

const graduationYear = ref<UIDateValue | null>({ year: 2028, month: 1, day: 1 });
const min = { year: 2025, month: 1, day: 1 };
const max = { year: 2030, month: 12, day: 31 };
</script>

<template>
  <UIYearPicker v-model="graduationYear" :min="min" :max="max" label="졸업 연도" editable />
</template>
