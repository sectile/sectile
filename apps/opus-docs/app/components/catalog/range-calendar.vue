<script setup lang="ts">
import { UIRangeCalendar, type UIDateValue } from "@connextable/ui";
import { ref } from "vue";

defineProps<{ readonly?: boolean }>();

const stay = ref<{ start: UIDateValue; end: UIDateValue } | null>({
  start: { year: 2026, month: 8, day: 22 },
  end: { year: 2026, month: 8, day: 25 },
});
</script>

<template>
  <UIRangeCalendar v-model="stay" label="숙박 달력" clearable :readonly="readonly" />
</template>
