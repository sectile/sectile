<script setup lang="ts">
import type { DateValue } from '@sectile/temporal/date-field'
import { provideFormBoundary } from '@sectile/vue/form-boundary'
import {
  MonthPickerCell, MonthPickerGrid, MonthPickerInput, MonthPickerRoot,
} from '@sectile/vue/temporal/month-picker'
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import UIOpeningIcon from '../shared/UIOpeningIcon.vue'
import UICalendarNavigationButton from './UICalendarNavigationButton.vue'
import UICalendarPeriodHeader from './UICalendarPeriodHeader.vue'
import { vCalendarPage } from './calendar-page.motion'
import { calendarNavigationTarget } from './calendar.navigation'
import { useMessages } from '../shared/opus.messages'
import { useTemporalDisplay } from './temporal-display'
import type { CalendarMonthSlotProps, CalendarYearSlotProps } from './calendar-slots'
import { calendarStyles } from './calendar.style'
import { temporalMessages } from './temporal.messages'

const { highlighted, disabled, min, max, week, scope } = defineProps<{
  highlighted: DateValue
  scope: string
  week?: boolean | undefined
  /** The grid holds a list of months, which takes the height of the calendar from its period. */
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
const periodOpen = ref(false)
const monthHighlight = ref(highlighted)
const monthPolicies = computed(() => ({
  ...(min ? { min: { ...min, day: 1 } } : {}),
  ...(max ? { max: { ...max, day: 1 } } : {}),
}))

// Sectile connects the month grid through its input. That input is only for navigation.
provideFormBoundary()

watch(monthHighlight, () => {
  const active = period.value?.ownerDocument.activeElement
  const grid = active?.closest('[data-scope="month-picker"][role="grid"]')
  if (grid && period.value?.contains(grid)) focusHighlightedCell(grid)
}, { flush: 'post' })

function openPeriod() {
  monthHighlight.value = highlighted
  periodOpen.value = true
}

function chooseYear(year: number, month: number) {
  if (year === min?.year) month = Math.max(month, min.month)
  if (year === max?.year) month = Math.min(month, max.month)
  monthHighlight.value = { year, month, day: 1 }
}

const monthHandlers = defineComponentHandlers(MonthPickerRoot, {
  async 'update:modelValue'(date) {
    if (!date) return
    emit('navigate', date)
    periodOpen.value = false
    await nextTick()
    focusHighlightedCell(period.value)
  },
})

function focusHighlightedCell(grid: ParentNode | null) {
  grid?.querySelector<HTMLElement>("[role='gridcell'][tabindex='0']")?.focus({ preventScroll: true })
}
</script>

<template>
  <div ref="period">
    <MonthPickerRoot
      v-if="periodOpen"
      default-open
      :position="false"
      :disabled="disabled"
      :policies="monthPolicies"
      v-model:highlighted-value="monthHighlight"
      v-slot="state"
      v-bind="monthHandlers"
    >
      <MonthPickerInput hidden />
      <UICalendarPeriodHeader
        :view="state.view"
        choosing-month
        year-first
        :joined="joined"
        :disabled="disabled"
        :min="min"
        :max="max"
        @select-year="year => chooseYear(year, state.view.month)"
      >
        <template #previous>
          <UICalendarNavigationButton :direction="-1" :target="calendarNavigationTarget(state, 'month', -1, monthPolicies)"
            :label="messages.previousYear" scope="month-picker" unit="year" @navigate="monthHighlight = $event" />
        </template>
        <template #next>
          <UICalendarNavigationButton :direction="1" :target="calendarNavigationTarget(state, 'month', 1, monthPolicies)"
            :label="messages.nextYear" scope="month-picker" unit="year" @navigate="monthHighlight = $event" />
        </template>
        <template #grid>
          <MonthPickerGrid v-calendar-page="{ unit: 'year', index: state.view.year }" v-bind="calendarStyles({ disabled, readonly: false }, { view: 'year' }).grid">
            <div v-for="(months, index) in state.months" :key="index" role="row">
              <MonthPickerCell v-for="month in months" :key="month.month" v-slot="cell" :value="month" :aria-label="display.yearMonth(month)">
                <slot name="month" v-bind="cell" :text="display.month(month)">{{ display.month(month) }}</slot>
              </MonthPickerCell>
            </div>
          </MonthPickerGrid>
        </template>
        <template v-if="slots.year" #year="cell"><slot name="year" v-bind="cell" /></template>
      </UICalendarPeriodHeader>
    </MonthPickerRoot>
    <UICalendarPeriodHeader v-show="!periodOpen" :view="highlighted" :week="week" :year-first="scroll" :joined="joined">
      <template #previous><slot name="previous" /></template>
      <button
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
