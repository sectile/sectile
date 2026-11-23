<script setup lang="ts">
import { UIDateRangePicker, type UIDateValue } from "@connextable/ui";
import { ref } from "vue";

defineProps<{ readonly?: boolean }>();

const range = ref<{ start: UIDateValue; end: UIDateValue } | null>({
  start: { year: 2026, month: 8, day: 22 },
  end: { year: 2026, month: 8, day: 25 },
});
</script>

<template>
  <UIDateRangePicker v-model="range" clearable :readonly="readonly" />
</template>
