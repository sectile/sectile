<script setup lang="ts">
import { provideFormBoundary } from '@sectile/vue/form-boundary'
import {
  YearPickerRoot,
  YearPickerCell,
  YearPickerContent,
  YearPickerGrid,
  YearPickerTrigger,
  YearPickerYearList,
  type YearPickerOpenChangeRequestHandler,
} from '@sectile/vue/temporal/year-picker'
import type { DateValue } from '@sectile/temporal/date-field'
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useMessages } from '../shared/opus.messages'
import UIOpeningIcon from '../shared/UIOpeningIcon.vue'
import UICalendarNavigationButton from './UICalendarNavigationButton.vue'
import UICalendarPeriodRows from './UICalendarPeriodRows.vue'
import { vCalendarPage } from './calendar-page.motion'
import { calendarNavigationTarget } from './calendar.navigation'
import type { CalendarYearSlotProps } from './calendar-slots'
import { calendarListRecipe, calendarPeriodRecipe } from './calendar.style'
import { useTemporalDisplay } from './temporal-display'
import { temporalMessages } from './temporal.messages'

const { view, choosingMonth = false, yearFirst = false, min, max, leave, labels } = defineProps<{
  view: { year: number; month: number }
  choosingMonth?: boolean
  yearFirst?: boolean
  week?: boolean
  /** The period stands in for days that touch, so it takes their height. */
  joined?: boolean
  /** Lists the years in one column that scrolls instead of pages with buttons. */
  scroll?: boolean
  disabled?: boolean
  min?: DateValue | undefined
  max?: DateValue | undefined
  /** Shows the days again. Escape does it in the months, unless the list of years is open and takes the key first. */
  leave?: (() => void) | undefined
  labels?: { selectYear?: string; previousYears?: string; nextYears?: string }
}>()

const emit = defineEmits<{ 'select-year': [year: number] }>()
const slots = defineSlots<{
  default?: () => unknown
  previous?: () => unknown
  next?: () => unknown
  grid?: () => unknown
  year?: (props: CalendarYearSlotProps) => unknown
}>()
provideFormBoundary()
const display = useTemporalDisplay()
const messages = useMessages('temporal', temporalMessages)
const selectYearLabel = computed(() => labels?.selectYear ?? messages.value.selectYear)
const previousYearsLabel = computed(() => labels?.previousYears ?? messages.value.previousYears)
const nextYearsLabel = computed(() => labels?.nextYears ?? messages.value.nextYears)
// The view is another object after every move, so what follows from its year reads the number alone.
const shownYear = computed(() => view.year)
const currentYear = computed(() => ({ year: shownYear.value, month: 1, day: 1 }))
const yearPolicies = computed(() => ({
  ...(min ? { min: { year: min.year, month: 1, day: 1 } } : {}),
  ...(max ? { max: { year: max.year, month: 1, day: 1 } } : {}),
}))
const highlightedYear = ref(currentYear.value)
const yearOpen = defineModel<boolean>('yearOpen', { default: false })
const period = useTemplateRef<HTMLElement>('period')
watch(currentYear, (year) => { highlightedYear.value = year })
watch(() => choosingMonth, async (next) => {
  if (next) await nextTick()
  if (next === choosingMonth) yearOpen.value = next && yearFirst
})
onMounted(async () => {
  await nextTick()
  yearOpen.value = choosingMonth && yearFirst
})
let leaving = false
function leaveMonths(event: KeyboardEvent) {
  if (!leave || !choosingMonth || yearOpen.value || event.defaultPrevented) return
  event.preventDefault()
  leaving = true
  leave()
}

watch([yearOpen, () => choosingMonth], async ([showYears], _, onCleanup) => {
  let cancelled = false
  onCleanup(() => { cancelled = true })
  // Sectile assigns the grid's tab stop after the newly rendered cells register.
  await nextTick()
  if (cancelled) return
  if (leaving) {
    leaving = false
    return period.value?.querySelector<HTMLElement>(':scope > header > .opus-opening-trigger')?.focus({ preventScroll: true })
  }
  const selector = showYears ? ".opus-calendar-period-header__years [data-part='grid']" : ":scope > [data-part='grid']"
  const grid = period.value?.querySelector<HTMLElement>(selector)
  const cell = grid?.querySelector<HTMLElement>("[role='gridcell'][tabindex='0']")
  ;(cell ?? grid)?.focus({ preventScroll: true })
}, { flush: 'post' })

// The list of years is a view of the calendar rather than a panel over it, so a press beside it, such as one that just
// misses a button, keeps it. A press outside the calendar or its panel still closes it.
function keepYearsOpen({ reason, event, cancel }: Parameters<YearPickerOpenChangeRequestHandler>[0]) {
  if (reason !== 'interact-outside' || !event) return
  const calendar = period.value?.closest('[data-part="content"]') ?? period.value
  if (calendar && event.composedPath().includes(calendar)) cancel()
}
</script>

<template>
  <div ref="period" v-bind="calendarPeriodRecipe({ navigation: yearFirst ? 'yearFirst' : undefined, days: joined ? 'joined' : undefined, yearList: yearOpen ? 'open' : undefined, view: week ? 'week' : undefined }).root" @keydown.esc="leaveMonths">
    <header class="opus-calendar-period-header opus-calendar-navigation">
      <slot name="previous" />
      <slot v-if="!choosingMonth">
        <strong class="opus-control-text" data-opus-control-size="sm">{{ display.yearMonth(view) }}</strong>
      </slot>
      <YearPickerRoot
        v-if="choosingMonth"
        v-model:open="yearOpen"
        :model-value="currentYear"
        v-model:highlighted-value="highlightedYear"
        :policies="yearPolicies"
        :disabled="disabled"
        :position="false"
        :label="selectYearLabel"
        @open-change-request="keepYearsOpen"
        v-slot="state"
        @update:model-value="value => { if (value) emit('select-year', value.year) }"
      >
        <YearPickerTrigger class="opus-calendar-period-header__year opus-opening-trigger" :aria-label="`${display.year(view)}, ${selectYearLabel}`">
          {{ display.year(view) }} <UIOpeningIcon />
        </YearPickerTrigger>
        <YearPickerContent class="opus-calendar-period-header__years" :aria-label="selectYearLabel">
          <header v-if="!scroll" class="opus-calendar-navigation">
            <UICalendarNavigationButton :direction="-1" :target="calendarNavigationTarget(state, 'year', -1, yearPolicies)"
              :label="previousYearsLabel" scope="year-picker" unit="page" @navigate="highlightedYear = $event" />
            <strong class="opus-control-text" data-opus-control-size="sm">{{ display.yearRange(state.years[0]?.[0], state.years.at(-1)?.at(-1)) }}</strong>
            <UICalendarNavigationButton :direction="1" :target="calendarNavigationTarget(state, 'year', 1, yearPolicies)"
              :label="nextYearsLabel" scope="year-picker" unit="page" @navigate="highlightedYear = $event" />
          </header>
          <YearPickerGrid v-if="scroll">
            <YearPickerYearList v-slot="{ years }" v-bind="calendarListRecipe({ cells: 'year' }).root">
              <UICalendarPeriodRows :rows="years" :cell="YearPickerCell" :text="display.year" :label="display.year">
                <template v-if="slots.year" #default="cell"><slot name="year" v-bind="cell" /></template>
              </UICalendarPeriodRows>
            </YearPickerYearList>
          </YearPickerGrid>
          <YearPickerGrid v-else v-calendar-page="{ unit: 'years', index: state.years[0]?.[0]?.year ?? 0 }">
            <UICalendarPeriodRows :rows="state.years" :cell="YearPickerCell" :text="display.year" :label="display.year">
              <template v-if="slots.year" #default="cell"><slot name="year" v-bind="cell" /></template>
            </UICalendarPeriodRows>
          </YearPickerGrid>
        </YearPickerContent>
      </YearPickerRoot>
      <slot name="next" />
    </header>
    <slot name="grid" />
  </div>
</template>

<style scoped>
.opus-calendar-period {
  --opus-calendar-cell-height: var(--opus-control-height-sm);
  --opus-calendar-grid-gap: var(--opus-space-2xs);
  --opus-calendar-weekday-height: var(--opus-control-height-xs);
  --opus-calendar-period-gap: var(--opus-space-sm);
  --opus-calendar-period-body: calc(5 * var(--opus-calendar-cell-height) + 3 * var(--opus-calendar-grid-gap) + var(--opus-calendar-period-gap));

  display: grid;
  align-content: start;
  gap: var(--opus-calendar-period-gap);
  min-inline-size: 0;
  min-block-size: calc(var(--opus-calendar-cell-height) + var(--opus-calendar-period-gap) + var(--opus-calendar-period-body));
}

.opus-calendar-period[data-year-first] {
  --opus-calendar-period-body: calc(var(--opus-calendar-weekday-height) + 6 * var(--opus-calendar-cell-height) + 6 * var(--opus-calendar-grid-gap));
}

@supports (inline-size: 1cqi) {
  .opus-calendar-period[data-year-first] {
    --opus-calendar-day-column-gap: var(--opus-calendar-grid-gap);
    container-type: inline-size;
  }

  .opus-calendar-period[data-year-first][data-days="joined"],
  .opus-calendar-period[data-year-first]:has(> :is([data-scope="range-calendar"], [data-scope="week-calendar"], [data-scope="week-range-calendar"], [data-scope="date-range"], [data-scope="date-time-range"])[data-part="grid"]) {
    --opus-calendar-day-column-gap: 0px;
  }

  .opus-calendar-period[data-year-first] > .opus-calendar-period-header,
  .opus-calendar-period[data-year-first] > :slotted([data-part="grid"]) {
    --opus-calendar-day-size: calc((100cqi - 6 * var(--opus-calendar-day-column-gap)) / 7 / var(--opus-calendar-cell-ratio, 1));
    /* Six weeks, which every view of a paged calendar fills and the rows of a list are measured by. */
    --opus-calendar-period-page: calc(var(--opus-calendar-weekday-height) + 6 * var(--opus-calendar-day-size) + 6 * var(--opus-calendar-grid-gap));
    --opus-calendar-period-body: var(--opus-calendar-list-body, var(--opus-calendar-period-page));
  }
}

.opus-calendar-period-header {
  grid-auto-rows: minmax(var(--opus-calendar-cell-height), auto);
  row-gap: var(--opus-calendar-period-gap);
}

.opus-calendar-period-header__year {
  border-color: transparent;
}

.opus-calendar-period-header__years {
  display: flex;
  flex-direction: column;
  grid-column: 1 / -1;
  grid-row: 2;
  inline-size: 100%;
  min-block-size: var(--opus-calendar-period-body);
  max-block-size: none;
  /* In flow it never scrolls, and a page that slides in is not something to scroll to. */
  overflow: visible;
  padding: 0;
  border: 0;
  box-shadow: none;
  opacity: 1;
  translate: none;
  transition: none;
}

.opus-calendar-period > :slotted([data-part="grid"]),
.opus-calendar-period-header__years > :deep([data-part="grid"]) {
  grid-auto-rows: minmax(var(--opus-calendar-cell-height), 1fr);
}

.opus-calendar-period-header__years > .opus-calendar-navigation {
  min-block-size: var(--opus-calendar-cell-height);
}

.opus-calendar-period-header__years > :deep([data-part="grid"]) {
  flex: 1;
}

.opus-calendar-period > :slotted([data-part="grid"]) {
  min-block-size: var(--opus-calendar-period-body);
}

/* The weekday row keeps its own height while the rows of days share the rest. */
.opus-calendar-period > :slotted([data-part="grid"]:has(.opus-calendar-weekday)) {
  grid-template-rows: auto;
}

.opus-calendar-period[data-view="week"],
.opus-calendar-period[data-view="week"] > :slotted([data-part="grid"]) {
  min-block-size: 0;
}

.opus-calendar-period[data-year-first] > :slotted([data-part="grid"]:has([data-part="cell"])) {
  grid-auto-rows: auto;
  align-content: start;
}

/* Both grids stay registered with their picker. Only the active one takes up space. */
.opus-calendar-period[data-year-open] > :slotted([data-part="grid"]),
.opus-calendar-period:not([data-year-open]) .opus-calendar-period-header__years {
  display: none;
}

.opus-calendar-period[data-year-open] .opus-calendar-period-header > :slotted([data-part^="previous-"]),
.opus-calendar-period[data-year-open] .opus-calendar-period-header :slotted([data-part^="next-"]) {
  visibility: hidden;
}
</style>
