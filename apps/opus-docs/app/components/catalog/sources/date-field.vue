<script setup lang="ts">
import { type DateValue } from "@connextable/ui";
import { ref } from "vue";

defineProps<{ readonly?: boolean }>();

const value = ref<DateValue | null>({ year: 2026, month: 8, day: 22 });
</script>

<template>
  <UIDateField label="날짜" v-model="value" picker clearable :readonly="readonly" />
</template>
