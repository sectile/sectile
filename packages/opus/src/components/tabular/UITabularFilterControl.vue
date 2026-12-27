<script setup lang="ts">
import type { TabularQueryValue } from '@sectile/tabular'
import { tabularFilterPredicates } from '@sectile/tabular/query'
import { useColumnFilter } from '@sectile/vue/data-table'
import { computed, ref, watch } from 'vue'
import UINumberField from '../text-input/UINumberField.vue'
import UISearchField from '../text-input/UISearchField.vue'
import { UICheckboxGroup } from '../selection/selection.components'
import UIRadioGroup from '../selection/UIRadioGroup.vue'
import UISwitch from '../selection/UISwitch.vue'
import { useMessages } from '../shared/opus.messages'
import { useDebouncedWrite, type TabularFilterController, type TabularFilterKind, type TabularFilterOption } from './tabular.query'
import { tabularMessages } from './tabular.messages'
import UITabularFilterDateRange from './UITabularFilterDateRange.vue'
import type { CalendarGranularity } from '../temporal/temporal.runtime'

const props = defineProps<{
  /** The Table, Grid or TreeGrid controller whose query holds the filter. */
  controller: TabularFilterController
  /** The column the filter applies to; it declares the `filter` capability. */
  column: string
  /** Names the control for assistive technology, usually the column's name. */
  label: string
  /** Which control to show: text, single or multiple choice, number range, date range or toggle. */
  kind?: TabularFilterKind
  /**
   * What a `date` range calendar picks: a day (the default), a week, a month or a year. A `number` column of
   * years takes `year` and filters by whole years. The control reads it once, like `kind`.
   */
  granularity?: CalendarGranularity
  /** The predicate of the descriptor; defaults to the one that fits the control. */
  predicate?: string
  /** The descriptor this control edits, for a column with several. Without it the control edits the filter the column has. */
  id?: string
  /** The choices of `choice` and `multiple` controls. */
  options?: readonly TabularFilterOption[]
  /** Milliseconds a typed value waits before it filters; Enter and leaving the field filter at once. */
  debounce?: number
}>()

// Read once when the control is made: a control stands for one descriptor.
const kind = props.kind ?? 'text'
const delay = props.debounce ?? 250
const options = computed(() => props.options ?? [])

const messages = useMessages('tabular', tabularMessages)
const filter = useColumnFilter(props.controller, {
  ...props.id === undefined ? {} : { id: props.id },
  predicate: props.predicate ?? tabularFilterPredicates[kind],
  columnID: props.column,
})

const asText = (value: TabularQueryValue | null) => typeof value === 'string' ? value : typeof value === 'number' ? String(value) : ''
const asRange = (value: TabularQueryValue | null): { min?: string; max?: string } => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return {}
  const { min, max } = value as { min?: TabularQueryValue; max?: TabularQueryValue }
  return { ...(min === undefined || min === null ? {} : { min: String(min) }), ...(max === undefined || max === null ? {} : { max: String(max) }) }
}

// Text and range fields keep a draft while the person types, so the query changes after the pause, not per key.
const draft = ref(asText(filter.value))
const range = ref(asRange(filter.value))
const textWrite = useDebouncedWrite<string>(text => { filter.value = text.trim() === '' ? null : text }, delay)
const rangeWrite = useDebouncedWrite<{ min?: string; max?: string }>(next => {
  const numeric = kind === 'number'
  const bound = (text: string | undefined) => text === undefined || text === '' ? undefined : numeric ? Number(text) : text
  const min = bound(next.min)
  const max = bound(next.max)
  filter.value = min === undefined && max === undefined ? null : { ...(min === undefined ? {} : { min }), ...(max === undefined ? {} : { max }) }
}, delay)

// A change that did not come from this control, such as a cleared chip, replaces the draft once nothing is pending.
watch(filter, value => {
  if (!textWrite.isPending()) draft.value = asText(value)
  if (!rangeWrite.isPending()) range.value = asRange(value)
})

function typeText(text: string | number) {
  draft.value = String(text)
  textWrite.push(draft.value)
  // An emptied field, by the clear button, Escape or deleting the text, removes the filter at once. The search
  // field requests only a query it requested before, and the pause here applies text the field never requested.
  if (draft.value === '') textWrite.flush()
}
// A number field and a date field settle a value (on Enter, a blur, a step or a picked day), so the bound filters at once.
function setBound(end: 'min' | 'max', text: string | null) {
  const { [end]: _previous, ...rest } = range.value
  range.value = text === null || text === '' ? rest : { ...rest, [end]: text }
  rangeWrite.push(range.value)
  rangeWrite.flush()
}

// A calendar settles both ends at once, so the range filters with one write.
function setRange({ min, max }: { min: string | null; max: string | null }) {
  range.value = { ...(min === null ? {} : { min }), ...(max === null ? {} : { max }) }
  rangeWrite.push(range.value)
  rangeWrite.flush()
}

// The radio group identifies each entry by a non-empty value, so Any is a value no option has instead of ''.
const anyValue = computed(() => {
  let value = 'any'
  while (options.value.some(option => option.value === value)) value += '*'
  return value
})
const choice = computed({
  get: () => filter.value === null ? anyValue.value : asText(filter.value),
  set: (value: string) => { filter.value = value === anyValue.value ? null : value },
})
const choices = computed({
  get: () => Array.isArray(filter.value) ? filter.value.filter((entry): entry is string => typeof entry === 'string') : [],
  set: (value: readonly string[]) => { filter.value = value.length === 0 ? null : [...value] },
})
const toggled = computed({
  get: () => filter.value === true,
  set: (value: boolean) => { filter.value = value ? true : null },
})
const choiceOptions = computed(() => [{ value: anyValue.value, label: messages.value.filterAny }, ...options.value])
</script>

<template>
  <div class="opus-tabular-filter-control" :data-kind="kind" role="group" :aria-label="label">
    <UISearchField
      v-if="kind === 'text'"
      size="sm"
      :model-value="draft"
      :label="label"
      :placeholder="messages.filterText"
      @update:model-value="typeText"
      @search="textWrite.flush()"
      @blur="textWrite.flush()"
    />
    <UIRadioGroup v-else-if="kind === 'choice'" size="sm" v-model="choice" :options="choiceOptions" :aria-label="label" />
    <UICheckboxGroup v-else-if="kind === 'multiple'" size="sm" v-model="choices" :options="options" :aria-label="label" />
    <UISwitch v-else-if="kind === 'toggle'" v-model="toggled" :label="label" />
    <UITabularFilterDateRange v-else-if="kind === 'number' && granularity === 'year'" :label="label" years granularity="year"
      :min="range.min" :max="range.max" @range="setRange" />
    <div v-else-if="kind === 'number'" class="opus-tabular-filter-control__range">
      <UINumberField
        size="sm" clearable
        :model-value="range.min ?? null"
        :aria-label="messages.filterMinimum(label)"
        @update:model-value="setBound('min', $event)"
      />
      <UINumberField
        size="sm" clearable
        :model-value="range.max ?? null"
        :aria-label="messages.filterMaximum(label)"
        @update:model-value="setBound('max', $event)"
      />
    </div>
    <UITabularFilterDateRange v-else :label="label" :granularity="granularity" :min="range.min" :max="range.max" @range="setRange" />
  </div>
</template>

<style>
@layer opus.sectile {
  .opus-tabular-filter-control {
    display: grid;
    gap: var(--opus-space-xs);
    min-inline-size: 0;
  }

  .opus-tabular-filter-control__range {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--opus-space-xs);
  }
}
</style>
