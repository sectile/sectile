<script setup lang="ts">
import {
  UIDatePickerValue,
  UIYearPicker,
  UIYearPickerAnchor,
  UIYearPickerCell,
  UIYearPickerContent,
  UIYearPickerPortal,
  UIYearPickerGrid,
  UIYearPickerInput,
  UIYearPickerNextPage,
  UIYearPickerPreviousPage,
  UIYearPickerTrigger,
  useTemporalDisplay,
} from "@connextable/ui";

import { ref } from "vue";
const graduationYear = ref({ year: 2028, month: 1, day: 1 })

const display = useTemporalDisplay();
</script>

<template>
  <UIYearPicker v-model="graduationYear" v-slot="{ value, years }">
    <UIYearPickerAnchor>
      <UIYearPickerInput hidden />
      <UIDatePickerValue :value="value" granularity="year" placeholder="연도 선택" />
      <UIYearPickerTrigger label="연도 선택 열기" />
    </UIYearPickerAnchor>
    <UIYearPickerPortal>
      <UIYearPickerContent>
        <UIYearPickerPreviousPage />
        <strong>{{ display.yearRange(years[0]?.[0], years.at(-1)?.at(-1)) }}</strong>
        <UIYearPickerNextPage />
        <UIYearPickerGrid>
          <UIYearPickerCell v-for="year in years.flat()" :key="year.year" :value="year">
            {{ display.year(year) }}
          </UIYearPickerCell>
        </UIYearPickerGrid>
      </UIYearPickerContent>
    </UIYearPickerPortal>
  </UIYearPicker>
</template>
