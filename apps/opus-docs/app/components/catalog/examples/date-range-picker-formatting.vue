<script setup lang="ts">
import {
  type TemporalDisplayFormats,
} from "@connextable/ui";
import { ref } from "vue";

const range = ref({ start: { year: 2026, month: 8, day: 22 }, end: { year: 2026, month: 8, day: 25 } });
const formats: TemporalDisplayFormats = {
  date: { year: "numeric", month: "long", day: "numeric", weekday: "short" },
  yearMonth: { year: "numeric", month: "2-digit" },
};
const showWeekday = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="showWeekday" variant="outline" size="sm" label="요일 표시" />
    </template>
    <div class="formatting-example">
      <UITemporalProvider :formats="showWeekday ? formats : undefined">
        <UIDateRangeField picker v-model="range" input-layout="summary" label="표기 예제의 날짜 범위" />
      </UITemporalProvider>
    </div>
  </PlaygroundExample>
</template>

<style scoped>
.formatting-example {
  display: grid;
  justify-items: start;
  gap: var(--ui-space-sm);
  inline-size: min(100%, 22rem);
}
</style>
