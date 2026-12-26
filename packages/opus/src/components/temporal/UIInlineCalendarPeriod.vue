<script setup lang="ts">
import { createCalendarMonthWeeks, isCalendarValueAvailable, type CalendarPolicies } from '@sectile/temporal/calendar'
import type { DateValue } from '@sectile/temporal/date-field'
import { provideFormBoundary } from '@sectile/vue/form-boundary'
import {
  MonthPickerCell, MonthPickerGrid, MonthPickerRoot, MonthPickerYearList, type MonthPickerRootSlotProps, type MonthPickerYearListExpose,
} from '@sectile/vue/temporal/month-picker'
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import UIOpeningIcon from '../shared/UIOpeningIcon.vue'
import UICalendarNavigationButton from './UICalendarNavigationButton.vue'
import UICalendarPeriodHeader from './UICalendarPeriodHeader.vue'
import UICalendarPeriodRows from './UICalendarPeriodRows.vue'
import { vCalendarPage } from './calendar-page.motion'
import { calendarNavigationTarget } from './calendar.navigation'
import { useMessages } from '../shared/opus.messages'
import { useTemporalDisplay } from './temporal-display'
import type { CalendarMonthSlotProps, CalendarYearSlotProps } from './calendar-slots'
import { calendarListRecipe, calendarStyles } from './calendar.style'
import { temporalMessages } from './temporal.messages'

const { highlighted, disabled, policies, week, scope, scroll } = defineProps<{
  highlighted: DateValue
  scope: string
  week?: boolean | undefined
  /** The grid holds a list of months, which takes the height of the calendar from its period. Years and months scroll as well. */
  scroll?: boolean
  joined?: boolean
  disabled: boolean
  /** The days that the calendar offers. */
  policies?: CalendarPolicies | undefined
}>()
const emit = defineEmits<{ navigate: [date: DateValue] }>()
const slots = defineSlots<{
  previous?: () => unknown
  next?: () => unknown
  grid?: () => unknown
  month?: (props: CalendarMonthSlotProps) => unknown
  year?: (props: CalendarYearSlotProps) => unknown
}>()
const display = useTemporalDisplay()
const messages = useMessages('temporal', temporalMessages)
const period = useTemplateRef<HTMLElement>('period')
const title = useTemplateRef<HTMLButtonElement>('title')
const periodOpen = ref(false)
const yearList = useTemplateRef<MonthPickerYearListExpose>('yearList')
// The year a list of months has scrolled to; a page shows the year of its highlight.
const scrolledYear = ref<number>()
// A month can be chosen when one of its days can.
const monthPolicies = computed(() => {
  const { min, max } = policies ?? {}
  return {
    ...(min ? { min: { ...min, day: 1 } } : {}),
    ...(max ? { max: { ...max, day: 1 } } : {}),
    ...(policies?.unavailable ? {
      unavailable: (month: DateValue) => !createCalendarMonthWeeks(month).some(days => days.some(day => day && isCalendarValueAvailable(day, policies))),
    } : {}),
  }
})

// The months only navigate, so they take no part in a form around the calendar.
provideFormBoundary()

function openPeriod() {
  scrolledYear.value = undefined
  periodOpen.value = true
}

/** Highlights a month of a year and shows that year, also when the highlight is there already. */
function chooseYear({ browseTo, view }: MonthPickerRootSlotProps, year: number) {
  browseTo({ year })
  yearList.value?.showYear({ year, month: view.month })
}

function toggleYears(open: boolean, state: MonthPickerRootSlotProps) {
  if (open) chooseYear(state, scrolledYear.value ?? state.view.year)
}

async function leaveMonths() {
  periodOpen.value = false
  await nextTick()
  title.value?.focus({ preventScroll: true })
}

const monthHandlers = defineComponentHandlers(MonthPickerRoot, {
  async 'update:modelValue'(date) {
    if (!date) return
    emit('navigate', date)
    periodOpen.value = false
    await nextTick()
    period.value?.querySelector<HTMLElement>("[role='gridcell'][tabindex='0']")?.focus({ preventScroll: true })
  },
})
</script>

<template>
  <div ref="period">
    <MonthPickerRoot
      v-if="periodOpen"
      inline
      :disabled="disabled"
      :policies="monthPolicies"
      :default-highlighted-value="highlighted"
      v-slot="state"
      v-bind="monthHandlers"
    >
      <UICalendarPeriodHeader
        :view="{ ...state.view, year: scrolledYear ?? state.view.year }"
        :scroll="scroll"
        choosing-month
        year-first
        :joined="joined"
        :disabled="disabled"
        :min="policies?.min"
        :max="policies?.max"
        :leave="leaveMonths"
        @select-year="year => chooseYear(state, year)"
        @update:year-open="open => toggleYears(open, state)"
      >
        <template v-if="!scroll" #previous>
          <UICalendarNavigationButton :direction="-1" :target="calendarNavigationTarget(state, 'month', -1, monthPolicies)"
            :label="messages.previousYear" scope="month-picker" unit="year" @navigate="state.browseTo" />
        </template>
        <template v-if="!scroll" #next>
          <UICalendarNavigationButton :direction="1" :target="calendarNavigationTarget(state, 'month', 1, monthPolicies)"
            :label="messages.nextYear" scope="month-picker" unit="year" @navigate="state.browseTo" />
        </template>
        <template #grid>
          <MonthPickerGrid v-if="scroll" v-bind="calendarStyles({ disabled, readonly: false }, { view: 'year' }).grid">
            <MonthPickerYearList
              ref="yearList" v-slot="{ value: year, months }" v-bind="calendarListRecipe({ cells: 'month' }).root" :year-label="display.year"
              @update:visible-year="scrolledYear = $event.year"
            >
              <div class="opus-calendar-list-title" aria-hidden="true">{{ display.year(year) }}</div>
              <UICalendarPeriodRows :rows="months" :cell="MonthPickerCell" :text="display.month" :label="display.yearMonth">
                <template v-if="slots.month" #default="cell"><slot name="month" v-bind="cell" /></template>
              </UICalendarPeriodRows>
            </MonthPickerYearList>
          </MonthPickerGrid>
          <MonthPickerGrid v-else v-calendar-page="{ unit: 'year', index: state.view.year }" v-bind="calendarStyles({ disabled, readonly: false }, { view: 'year' }).grid">
            <UICalendarPeriodRows :rows="state.months" :cell="MonthPickerCell" :text="display.month" :label="display.yearMonth">
              <template v-if="slots.month" #default="cell"><slot name="month" v-bind="cell" /></template>
            </UICalendarPeriodRows>
          </MonthPickerGrid>
        </template>
        <template v-if="slots.year" #year="cell"><slot name="year" v-bind="cell" /></template>
      </UICalendarPeriodHeader>
    </MonthPickerRoot>
    <UICalendarPeriodHeader v-show="!periodOpen" :view="highlighted" :week="week" :year-first="scroll" :joined="joined">
      <template #previous><slot name="previous" /></template>
      <button
        ref="title"
        type="button"
        :data-scope="scope"
        data-part="year-view-trigger"
        class="opus-opening-trigger"
        :aria-label="`${display.yearMonth(highlighted)}, ${messages.chooseMonthYear}`"
        :disabled="disabled"
        @click="openPeriod"
      >
        {{ display.yearMonth(highlighted) }} <UIOpeningIcon />
      </button>
      <template #next><slot name="next" /></template>
      <template #grid><slot name="grid" /></template>
    </UICalendarPeriodHeader>
  </div>
</template>
