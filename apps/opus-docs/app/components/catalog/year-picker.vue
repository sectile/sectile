<script setup lang="ts">
import { type DateValue } from "@connextable/ui";
import { ref } from "vue";

defineProps<{ readonly?: boolean }>();

const graduationYear = ref<DateValue | null>({ year: 2028, month: 1, day: 1 });
</script>

<template>
  <UIYearPicker v-model="graduationYear" clearable :readonly="readonly" />
</template>
