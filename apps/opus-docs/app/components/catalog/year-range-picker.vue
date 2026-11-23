<script setup lang="ts">
import { UIYearRangePicker, type UIDateValue } from "@connextable/ui";
import { ref } from "vue";

defineProps<{ readonly?: boolean }>();

const roadmap = ref<{ start: UIDateValue; end: UIDateValue } | null>({
  start: { year: 2026, month: 1, day: 1 },
  end: { year: 2030, month: 1, day: 1 },
});
</script>

<template>
  <UIYearRangePicker v-model="roadmap" clearable :readonly="readonly" />
</template>
