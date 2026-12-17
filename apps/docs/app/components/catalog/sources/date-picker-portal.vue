<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { useTemporalDisplay } from '@sectile/opus'
import { ref } from 'vue'

const { portal = true } = defineProps<{ portal?: boolean }>()

const date = ref({ year: 2026, month: 8, day: 22 })
const display = useTemporalDisplay()
</script>

<template>
  <UIDateField picker v-model="date" v-slot="{ dates, view }">
    <UIDateFieldAnchor>
      <UIDateFieldInput aria-label="날짜" />
      <UIDateFieldTrigger label="날짜 선택 창 열기" />
    </UIDateFieldAnchor>
    <UIDateFieldPortal :disabled="!portal">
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
    </UIDateFieldPortal>
  </UIDateField>
</template>
