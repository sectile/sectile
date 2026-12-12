<script setup lang="ts">
import type { TabularQueryValue } from '@sectile/tabular'
import { useColumnFilter } from '@sectile/vue/data-table'
import { computed, ref, watch } from 'vue'
import UIInput from '../text-input/UIInput.vue'
import UINumberField from '../text-input/UINumberField.vue'
import { UIDateField, type DateValue } from '../temporal/temporal.runtime'
import { UICheckboxGroup } from '../selection/selection.components'
import UIRadioGroup from '../selection/UIRadioGroup.vue'
import UISwitch from '../selection/UISwitch.vue'
import { useMessages } from '../shared/opus.messages'
import { defaultFilterPredicate, useDebouncedWrite, type TabularFilterController, type TabularFilterKind, type TabularFilterOption } from './tabular.query'
import { tabularMessages } from './tabular.messages'

const props = defineProps<{
  /** The Table, Grid or TreeGrid controller whose query holds the filter. */
  controller: TabularFilterController
  /** The column the filter applies to; it declares the `filter` capability. */
  column: string
  /** Names the control for assistive technology, usually the column's name. */
  label: string
  /** Which control to show: text, single or multiple choice, number range, date range or toggle. */
  kind?: TabularFilterKind
  /** The predicate of the descriptor; defaults to the one that fits the control. */
  predicate?: string
  /** The descriptor's id; defaults to the column, so one control per column shares its filter. */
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
  id: props.id ?? props.column,
  predicate: props.predicate ?? defaultFilterPredicate[kind],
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
}
// A number field and a date field settle a value (on Enter, a blur, a step or a picked day), so the bound filters at once.
function setBound(end: 'min' | 'max', text: string | null) {
  const { [end]: _previous, ...rest } = range.value
  range.value = text === null || text === '' ? rest : { ...rest, [end]: text }
  rangeWrite.push(range.value)
  rangeWrite.flush()
}
const pad = (value: number, width: number) => String(value).padStart(width, '0')
const toDateValue = (text: string | undefined): DateValue | null => {
  const match = text === undefined ? null : /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  return match === null ? null : { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) }
}
const fromDateValue = (value: DateValue | null) => value === null ? null : `${pad(value.year, 4)}-${pad(value.month, 2)}-${pad(value.day, 2)}`

const choice = computed({
  get: () => asText(filter.value),
  set: (value: string) => { filter.value = value === '' ? null : value },
})
const choices = computed({
  get: () => Array.isArray(filter.value) ? filter.value.filter((entry): entry is string => typeof entry === 'string') : [],
  set: (value: readonly string[]) => { filter.value = value.length === 0 ? null : [...value] },
})
const toggled = computed({
  get: () => filter.value === true,
  set: (value: boolean) => { filter.value = value ? true : null },
})
const choiceOptions = computed(() => [{ value: '', label: messages.value.filterAny }, ...options.value])
</script>

<template>
  <div class="opus-tabular-filter-control" :data-kind="kind" role="group" :aria-label="label">
    <UIInput
      v-if="kind === 'text'"
      type="search"
      size="sm"
      :model-value="draft"
      :aria-label="label"
      :placeholder="messages.filterText"
      @update:model-value="typeText"
      @keydown.enter="textWrite.flush()"
      @blur="textWrite.flush()"
    />
    <UIRadioGroup v-else-if="kind === 'choice'" v-model="choice" :options="choiceOptions" :aria-label="label" />
    <UICheckboxGroup v-else-if="kind === 'multiple'" v-model="choices" :options="options" :aria-label="label" />
    <UISwitch v-else-if="kind === 'toggle'" v-model="toggled" :label="label" />
    <div v-else-if="kind === 'number'" class="opus-tabular-filter-control__range">
      <UINumberField
        size="sm" clearable
        :model-value="range.min ?? null"
        :aria-label="messages.filterMinimum"
        @update:model-value="setBound('min', $event)"
      />
      <UINumberField
        size="sm" clearable
        :model-value="range.max ?? null"
        :aria-label="messages.filterMaximum"
        @update:model-value="setBound('max', $event)"
      />
    </div>
    <div v-else class="opus-tabular-filter-control__range" data-stacked>
      <UIDateField
        picker clearable size="sm"
        :model-value="toDateValue(range.min)"
        :aria-label="messages.filterFrom"
        @update:model-value="setBound('min', fromDateValue($event as DateValue | null))"
      />
      <UIDateField
        picker clearable size="sm"
        :model-value="toDateValue(range.max)"
        :aria-label="messages.filterTo"
        @update:model-value="setBound('max', fromDateValue($event as DateValue | null))"
      />
    </div>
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

  /* A date bound is a field and a picker button, so the two bounds stack rather than share one row. */
  .opus-tabular-filter-control__range[data-stacked] {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
