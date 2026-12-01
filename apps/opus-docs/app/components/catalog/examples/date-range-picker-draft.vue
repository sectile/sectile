<script setup lang="ts">
import {
  useTemporalDisplay,
  type DateValue,
} from "@connextable/ui";
import { ref } from "vue";
const range = ref<{ start: DateValue; end: DateValue } | null>(null);
const display = useTemporalDisplay();
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <UIDateRangeField picker v-model="range" :default-highlighted-value="{ year: 2026, month: 8, day: 22 }" v-slot="{ dates, value }">
      <UIDateRangeFieldAnchor>
        <UIDateRangeFieldStartInput hidden />
        <UIDateRangeFieldEndInput hidden />
        <UIDateRangeFieldValue :value="value" />
        <UIDateRangeFieldTrigger label="일정의 날짜 범위 고르기" />
      </UIDateRangeFieldAnchor>
      <UIDateRangeFieldContent>
        <p>첫날과 마지막 날을 차례로 고르세요.</p>
        <UIDateRangeFieldGrid>
          <UIDateRangeFieldCell v-for="day in dates.flat()" :key="`${day.year}-${day.month}-${day.day}`" :value="day">
            {{ display.day(day) }}
          </UIDateRangeFieldCell>
        </UIDateRangeFieldGrid>
      </UIDateRangeFieldContent>
    </UIDateRangeField>
    <template #footer>
      <output>{{ range ? `확정 날짜 ${display.date(range.start)}–${display.date(range.end)}` : "확정한 범위 없음" }}</output>
    </template>
  </PlaygroundExample>
</template>
