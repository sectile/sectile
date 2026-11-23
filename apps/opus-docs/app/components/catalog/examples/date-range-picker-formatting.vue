<script setup lang="ts">
import {
  UIToggleButton,
  UIDateRangePicker,
  UITemporalProvider,
  type UITemporalDisplayFormats,
} from "@connextable/ui";
import { ref } from "vue";

const range = ref({ start: { year: 2026, month: 8, day: 22 }, end: { year: 2026, month: 8, day: 25 } });
const formats: UITemporalDisplayFormats = {
  date: { year: "numeric", month: "long", day: "numeric", weekday: "short" },
  yearMonth: { year: "numeric", month: "2-digit" },
};
const showWeekday = ref(false);
</script>

<template>
  <div class="formatting-example">
    <UIToggleButton variant="outline" size="sm" v-model="showWeekday">요일 표시</UIToggleButton>
    <UITemporalProvider :formats="showWeekday ? formats : undefined">
      <UIDateRangePicker v-model="range" label="표기 예제의 날짜 범위" />
    </UITemporalProvider>
  </div>
</template>

<style scoped>
.formatting-example {
  display: grid;
  justify-items: start;
  gap: var(--ui-space-sm);
  inline-size: min(100%, 22rem);
}
</style>
