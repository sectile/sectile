<script setup lang="ts">
import { createUIDateFieldFormat, createUIDateTimeFieldFormat, createUITimeFieldFormat, UIDateTimePicker, type UIDateTimeValue } from "@connextable/ui";
import { ref } from "vue";

const format = createUIDateTimeFieldFormat({
  date: createUIDateFieldFormat({ order: ["day", "month", "year"], literals: ["", "/", "/", ""] }),
  time: createUITimeFieldFormat({ precision: "minute" }),
  separator: " / ",
});
const appointment = ref<UIDateTimeValue | null>({
  date: { year: 2026, month: 8, day: 22 },
  time: { hour: 9, minute: 30, second: 0, millisecond: 0 },
});
</script>

<template>
  <UIDateTimePicker v-model="appointment" :format="format" input-layout="combined" label="예약 일시" />
</template>
