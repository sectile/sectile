<script setup lang="ts">
import { UIDateRangeField, type UIDateValue } from "@connextable/ui";
import { ref } from "vue";

defineProps<{ readonly?: boolean }>();

const range = ref<{ start: UIDateValue; end: UIDateValue } | null>({
  start: { year: 2026, month: 8, day: 22 },
  end: { year: 2026, month: 8, day: 25 },
});
</script>

<template>
  <UIDateRangeField v-model="range" start-label="시작일" end-label="종료일" clearable :readonly="readonly" />
</template>
