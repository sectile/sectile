<script setup lang="ts">
import { type DateValue } from "@connextable/ui";
import { ref } from "vue";

defineProps<{ readonly?: boolean }>();

const date = ref<DateValue | null>({ year: 2026, month: 8, day: 22 });
</script>

<template>
  <UIDatePicker v-model="date" clearable :readonly="readonly" />
</template>
