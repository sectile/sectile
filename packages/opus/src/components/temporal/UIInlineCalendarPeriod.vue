<script setup lang="ts">
import type { DateValue } from '@sectile/temporal/date-field'
import { provideFormBoundary } from '@sectile/vue/form-boundary'
import {
  MonthPickerCell, MonthPickerGrid, MonthPickerRoot, MonthPickerYearList, type MonthPickerYearListExpose,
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

const { highlighted, disabled, min, max, week, scope, scroll } = defineProps<{
  highlighted: DateValue
  scope: string
  week?: boolean | undefined
  /** The grid holds a list of months, which takes the height of the calendar from its period. Years and months scroll as well. */
  scroll?: boolean
  joined?: boolean
  disabled: boolean
  min?: DateValue | undefined
  max?: DateValue | undefined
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
const yearsOpen = ref(false)
const monthHighlight = ref(highlighted)
const yearList = useTemplateRef<MonthPickerYearListExpose>('yearList')
// The year a list of months has scrolled to; a page shows the year of its highlight.
const scrolledYear = ref<number>()
const monthPolicies = computed(() => ({
  ...(min ? { min: { ...min, day: 1 } } : {}),
  ...(max ? { max: { ...max, day: 1 } } : {}),
}))

// The months only navigate, so they take no part in a form around the calendar.
provideFormBoundary()

function openPeriod() {
  monthHighlight.value = highlighted
  scrolledYear.value = undefined
  yearsOpen.value = false
  periodOpen.value = true
}

/** Highlights a month of a year and shows that year, also when the highlight is there already. */
function chooseYear(year: number, month: number) {
  if (year === min?.year) month = Math.max(month, min.month)
  if (year === max?.year) month = Math.min(month, max.month)
  monthHighlight.value = { year, month, day: 1 }
  yearList.value?.showYear({ year, month })
}

function toggleYears(open: boolean, { year, month }: { year: number; month: number }) {
  yearsOpen.value = open
  if (open) chooseYear(scrolledYear.value ?? year, month)
}

/** Escape leaves the months for the days before it closes what holds the calendar. An open list of years takes it first. */
async function leaveMonths(event: KeyboardEvent) {
  if (!periodOpen.value || yearsOpen.value || event.defaultPrevented) return
  event.preventDefault()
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
  <div ref="period" @keydown.esc="leaveMonths">
    <MonthPickerRoot
      v-if="periodOpen"
      inline
      :disabled="disabled"
      :policies="monthPolicies"
      v-model:highlighted-value="monthHighlight"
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
        :min="min"
        :max="max"
        @select-year="year => chooseYear(year, state.view.month)"
        @update:year-open="open => toggleYears(open, state.view)"
      >
        <template v-if="!scroll" #previous>
          <UICalendarNavigationButton :direction="-1" :target="calendarNavigationTarget(state, 'month', -1, monthPolicies)"
            :label="messages.previousYear" scope="month-picker" unit="year" @navigate="monthHighlight = $event" />
        </template>
        <template v-if="!scroll" #next>
          <UICalendarNavigationButton :direction="1" :target="calendarNavigationTarget(state, 'month', 1, monthPolicies)"
            :label="messages.nextYear" scope="month-picker" unit="year" @navigate="monthHighlight = $event" />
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
