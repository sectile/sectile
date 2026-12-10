<script setup lang="ts">
import { ChevronLeft, ChevronRight } from "@lucide/vue";
import { useTemporalDisplay } from "@connextable/ui";
import { ref } from "vue";

const date = ref({ year: 2026, month: 8, day: 22 });
const display = useTemporalDisplay();
</script>

<template>
  <UIDateField picker v-model="date" :unavailable="(day) => day.year === 2026 && day.month === 8 && day.day === 24" v-slot="{ dates, view }">
    <UIDateFieldAnchor>
      <UIDateFieldInput aria-label="날짜" />
      <UIDateFieldTrigger label="날짜 선택 창 열기" />
    </UIDateFieldAnchor>
    <UIDateFieldContent>
      <header>
        <UIDateFieldPreviousMonth aria-label="이전 달"><ChevronLeft aria-hidden="true" /></UIDateFieldPreviousMonth>
        <strong>{{ display.yearMonth(view) }}</strong>
        <UIDateFieldNextMonth aria-label="다음 달"><ChevronRight aria-hidden="true" /></UIDateFieldNextMonth>
      </header>
      <UIDateFieldGrid>
        <div v-for="(week, index) in dates" :key="index" role="row">
          <UIDateFieldCell v-for="day in week" :key="[day.year, day.month, day.day].join('-')" :value="day">
            {{ display.day(day) }}
          </UIDateFieldCell>
        </div>
      </UIDateFieldGrid>
    </UIDateFieldContent>
  </UIDateField>
</template>
