<script setup lang="ts">
import {
  UIDatePickerValue,
  UIMonthPicker,
  UIMonthPickerAnchor,
  UIMonthPickerCell,
  UIMonthPickerContent,
  UIMonthPickerPortal,
  UIMonthPickerGrid,
  UIMonthPickerInput,
  UIMonthPickerNextYear,
  UIMonthPickerPreviousYear,
  UIMonthPickerTrigger,
  useTemporalDisplay,
} from "@connextable/ui";

import { ref } from "vue";
const billingMonth = ref({ year: 2026, month: 8, day: 1 })

const display = useTemporalDisplay();
</script>

<template>
  <UIMonthPicker v-model="billingMonth" v-slot="{ value, months, view }">
    <UIMonthPickerAnchor>
      <UIMonthPickerInput hidden />
      <UIDatePickerValue :value="value" granularity="month" placeholder="월 선택" />
      <UIMonthPickerTrigger label="월 선택 열기" />
    </UIMonthPickerAnchor>
    <UIMonthPickerPortal>
      <UIMonthPickerContent>
        <UIMonthPickerPreviousYear />
        <strong>{{ display.year(view) }}</strong>
        <UIMonthPickerNextYear />
        <UIMonthPickerGrid>
          <UIMonthPickerCell v-for="month in months.flat()" :key="month.year + '-' + month.month" :value="month">
            {{ display.month(month) }}
          </UIMonthPickerCell>
        </UIMonthPickerGrid>
      </UIMonthPickerContent>
    </UIMonthPickerPortal>
  </UIMonthPicker>
</template>
