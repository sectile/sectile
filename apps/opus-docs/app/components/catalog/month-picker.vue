<script setup lang="ts">
import { UIMonthPicker, type UIDateValue } from "@connextable/ui";
import { ref } from "vue";

defineProps<{ readonly?: boolean }>();

const billingMonth = ref<UIDateValue | null>({ year: 2026, month: 8, day: 1 });
</script>

<template>
  <UIMonthPicker v-model="billingMonth" clearable :readonly="readonly" />
</template>
