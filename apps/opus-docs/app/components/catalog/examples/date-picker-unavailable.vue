<script setup lang="ts">
import { UIDatePicker, UIDatePickerAnchor, UIDatePickerInput, UIDatePickerTrigger, UIDatePickerContent, UIDatePickerPreviousMonth, UIDatePickerNextMonth, UIDatePickerGrid, UIDatePickerCell, useTemporalDisplay } from "@connextable/ui";
import { ref } from "vue";

const date = ref({ year: 2026, month: 8, day: 22 });
const display = useTemporalDisplay();
</script>

<template>
  <UIDatePicker v-model="date" :policies="{ unavailable: (day) => day.year === 2026 && day.month === 8 && day.day === 24 }" v-slot="{ dates, view }">
    <UIDatePickerAnchor>
      <UIDatePickerInput aria-label="날짜" />
      <UIDatePickerTrigger label="날짜 선택 창 열기" />
    </UIDatePickerAnchor>
    <UIDatePickerContent>
      <header>
        <UIDatePickerPreviousMonth />
        <strong>{{ display.yearMonth(view) }}</strong>
        <UIDatePickerNextMonth />
      </header>
      <UIDatePickerGrid>
        <UIDatePickerCell v-for="day in dates.flat()" :key="[day.year, day.month, day.day].join('-')" :value="day">
          {{ display.day(day) }}
        </UIDatePickerCell>
      </UIDatePickerGrid>
    </UIDatePickerContent>
  </UIDatePicker>
</template>
