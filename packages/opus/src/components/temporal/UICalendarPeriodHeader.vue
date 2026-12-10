<script setup lang="ts">
import { provideFormBoundary } from '@sectile/vue/form-boundary'
import {
  YearPickerRoot,
  YearPickerCell,
  YearPickerContent,
  YearPickerGrid,
  YearPickerTrigger,
} from '@sectile/vue/temporal/year-picker'
import type { DateValue } from '@sectile/temporal/date-field'
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useMessages } from '../shared/opus.messages'
import UIOpeningIcon from '../shared/UIOpeningIcon.vue'
import UICalendarNavigationButton from './UICalendarNavigationButton.vue'
import { calendarNavigationTarget } from './calendar.navigation'
import { calendarPeriodRecipe } from './calendar.style'
import { useTemporalDisplay } from './temporal-display'
import { temporalMessages } from './temporal.messages'

const { view, choosingMonth = false, yearFirst = false, min, max, labels } = defineProps<{
  view: { year: number; month: number }
  choosingMonth?: boolean
  yearFirst?: boolean
  week?: boolean
  disabled?: boolean
  min?: DateValue | undefined
  max?: DateValue | undefined
  labels?: { selectYear?: string; previousYears?: string; nextYears?: string }
}>()

const emit = defineEmits<{ 'select-year': [year: number] }>()
provideFormBoundary()
const display = useTemporalDisplay()
const messages = useMessages('temporal', temporalMessages)
const selectYearLabel = computed(() => labels?.selectYear ?? messages.value.selectYear)
const previousYearsLabel = computed(() => labels?.previousYears ?? messages.value.previousYears)
const nextYearsLabel = computed(() => labels?.nextYears ?? messages.value.nextYears)
const currentYear = computed(() => ({ year: view.year, month: 1, day: 1 }))
const yearPolicies = computed(() => ({
  ...(min ? { min: { year: min.year, month: 1, day: 1 } } : {}),
  ...(max ? { max: { year: max.year, month: 1, day: 1 } } : {}),
}))
const highlightedYear = ref(currentYear.value)
const yearOpen = ref(false)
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
watch([yearOpen, () => choosingMonth], async ([showYears], _, onCleanup) => {
  let cancelled = false
  onCleanup(() => { cancelled = true })
  // Sectile assigns the grid's tab stop after the newly rendered cells register.
  await nextTick()
  if (cancelled) return
  const selector = showYears ? ".ui-calendar-period-header__years [data-part='grid']" : ":scope > [data-part='grid']"
  const grid = period.value?.querySelector<HTMLElement>(selector)
  const cell = grid?.querySelector<HTMLElement>("[role='gridcell'][tabindex='0']")
  ;(cell ?? grid)?.focus({ preventScroll: true })
}, { flush: 'post' })
</script>

<template>
  <div ref="period" v-bind="calendarPeriodRecipe({ navigation: yearFirst ? 'yearFirst' : undefined, yearList: yearOpen ? 'open' : undefined, view: week ? 'week' : undefined }).root">
    <header class="ui-calendar-period-header ui-calendar-navigation">
      <slot name="previous" />
      <slot v-if="!choosingMonth">
        <strong class="ui-control-text" data-ui-control-size="sm">{{ display.yearMonth(view) }}</strong>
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
        v-slot="state"
        @update:model-value="value => { if (value) emit('select-year', value.year) }"
      >
        <YearPickerTrigger class="ui-calendar-period-header__year ui-opening-trigger" :aria-label="`${display.year(view)}, ${selectYearLabel}`">
          {{ display.year(view) }} <UIOpeningIcon />
        </YearPickerTrigger>
        <YearPickerContent class="ui-calendar-period-header__years" :aria-label="selectYearLabel">
          <header class="ui-calendar-navigation">
            <UICalendarNavigationButton :direction="-1" :target="calendarNavigationTarget(state, 'year', -1, yearPolicies)"
              :label="previousYearsLabel" scope="year-picker" unit="page" @navigate="highlightedYear = $event" />
            <strong class="ui-control-text" data-ui-control-size="sm">{{ display.yearRange(state.years[0]?.[0], state.years.at(-1)?.at(-1)) }}</strong>
            <UICalendarNavigationButton :direction="1" :target="calendarNavigationTarget(state, 'year', 1, yearPolicies)"
              :label="nextYearsLabel" scope="year-picker" unit="page" @navigate="highlightedYear = $event" />
          </header>
          <YearPickerGrid>
            <div v-for="(years, index) in state.years" :key="index" role="row">
              <YearPickerCell v-for="year in years" :key="year.year" :value="year">
                {{ display.year(year) }}
              </YearPickerCell>
            </div>
          </YearPickerGrid>
        </YearPickerContent>
      </YearPickerRoot>
      <slot name="next" />
    </header>
    <slot name="grid" />
  </div>
</template>

<style scoped>
.ui-calendar-period {
  --ui-calendar-cell-height: var(--ui-control-height-small);
  --ui-calendar-grid-gap: var(--ui-space-2xs);
  --ui-calendar-period-gap: var(--ui-space-sm);
  --ui-calendar-period-body: calc(5 * var(--ui-calendar-cell-height) + 3 * var(--ui-calendar-grid-gap) + var(--ui-calendar-period-gap));

  display: grid;
  align-content: start;
  gap: var(--ui-calendar-period-gap);
  min-inline-size: 0;
  min-block-size: calc(var(--ui-calendar-cell-height) + var(--ui-calendar-period-gap) + var(--ui-calendar-period-body));
}

.ui-calendar-period[data-year-first] {
  --ui-calendar-period-body: calc(6 * var(--ui-calendar-cell-height) + 5 * var(--ui-calendar-grid-gap));
}

@supports (inline-size: 1cqi) {
  .ui-calendar-period[data-year-first] {
    --ui-calendar-day-column-gap: var(--ui-calendar-grid-gap);
    container-type: inline-size;
  }

  .ui-calendar-period[data-year-first]:has(> :is([data-scope="range-calendar"], [data-scope="date-range"], [data-scope="date-time-range"])[data-part="grid"]) {
    --ui-calendar-day-column-gap: 0px;
  }

  .ui-calendar-period[data-year-first] > .ui-calendar-period-header,
  .ui-calendar-period[data-year-first] > :slotted([data-part="grid"]) {
    --ui-calendar-day-size: max(var(--ui-calendar-cell-height), calc((100cqi - 6 * var(--ui-calendar-day-column-gap)) / 7));
    --ui-calendar-period-body: calc(6 * var(--ui-calendar-day-size) + 5 * var(--ui-calendar-grid-gap));
  }
}

.ui-calendar-period-header {
  grid-auto-rows: minmax(var(--ui-calendar-cell-height), auto);
  row-gap: var(--ui-calendar-period-gap);
}

.ui-calendar-period-header__year {
  border-color: transparent;
}

.ui-calendar-period-header__years {
  grid-column: 1 / -1;
  grid-row: 2;
  grid-template-rows: var(--ui-calendar-cell-height) minmax(0, 1fr);
  inline-size: 100%;
  min-block-size: var(--ui-calendar-period-body);
  max-block-size: none;
  padding: 0;
  border: 0;
  box-shadow: none;
  opacity: 1;
  translate: none;
  transition: none;
}

.ui-calendar-period > :slotted([data-part="grid"]),
.ui-calendar-period-header__years > :deep([data-part="grid"]) {
  grid-auto-rows: minmax(var(--ui-calendar-cell-height), 1fr);
}

.ui-calendar-period > :slotted([data-part="grid"]) {
  min-block-size: var(--ui-calendar-period-body);
}

.ui-calendar-period[data-view="week"],
.ui-calendar-period[data-view="week"] > :slotted([data-part="grid"]) {
  min-block-size: 0;
}

.ui-calendar-period[data-year-first] > :slotted([data-part="grid"]:has([data-part="cell"])) {
  grid-auto-rows: auto;
  align-content: start;
}

/* Both grids stay registered with their picker. Only the active one takes up space. */
.ui-calendar-period[data-year-open] > :slotted([data-part="grid"]),
.ui-calendar-period:not([data-year-open]) .ui-calendar-period-header__years {
  display: none;
}

.ui-calendar-period[data-year-open] .ui-calendar-period-header > :slotted([data-part^="previous-"]),
.ui-calendar-period[data-year-open] .ui-calendar-period-header :slotted([data-part^="next-"]) {
  visibility: hidden;
}
</style>
