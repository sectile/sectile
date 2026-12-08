<script setup lang="ts">
import { useTemporalDisplay, type DateValue } from "@connextable/ui";

const display = useTemporalDisplay();

const range = defineModel<{ start: DateValue; end: DateValue } | null>("range", { default: null });
</script>

<template>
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
        <div v-for="(week, index) in dates" :key="index" role="row">
          <UIDateRangeFieldCell v-for="day in week" :key="`${day.year}-${day.month}-${day.day}`" :value="day">
            {{ display.day(day) }}
          </UIDateRangeFieldCell>
        </div>
      </UIDateRangeFieldGrid>
    </UIDateRangeFieldContent>
  </UIDateRangeField>
</template>
