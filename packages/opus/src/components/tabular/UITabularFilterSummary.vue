<script setup lang="ts">
import type { TabularQueryValue } from '@sectile/tabular'
import { X } from '@lucide/vue'
import { computed } from 'vue'
import UIButton from '../button/UIButton.vue'
import { useMessages } from '../shared/opus.messages'
import { readFilters, type ActiveFilter, type TabularFilterController } from './tabular.query'
import { tabularMessages } from './tabular.messages'

const props = defineProps<{
  /** The Table, Grid or TreeGrid controller whose query holds the filters. */
  controller: TabularFilterController
  /** Column names for the chips, by column id; a column without one shows its id. */
  labels?: Readonly<Record<string, string>>
  /** Words for a filter's value, for example an option's label instead of its value; return null for the default words. */
  format?: (details: { readonly columnID: string | null; readonly predicate: string; readonly value: TabularQueryValue }) => string | null
}>()

const messages = useMessages('tabular', tabularMessages)
const dispatch = (event: object) => (props.controller as { dispatch(event: object): unknown }).dispatch(event)

const filters = computed(() => readFilters(props.controller.snapshot.value))

function words(value: TabularQueryValue): string {
  if (value === null) return ''
  if (typeof value === 'boolean') return value ? messages.value.filterYes : messages.value.filterNo
  if (Array.isArray(value)) return value.map(words).join(', ')
  if (typeof value === 'object') {
    const { min, max } = value as { min?: TabularQueryValue; max?: TabularQueryValue }
    const minimum = min === undefined || min === null ? null : words(min)
    const maximum = max === undefined || max === null ? null : words(max)
    return minimum === null && maximum === null ? '' : messages.value.filterRange({ minimum, maximum })
  }
  return String(value)
}

function nameOf(filter: ActiveFilter) {
  return filter.columnID === null ? filter.id : props.labels?.[filter.columnID] ?? filter.columnID
}

const chips = computed(() => filters.value.map(filter => ({
  id: filter.id,
  label: nameOf(filter),
  text: props.format?.({ columnID: filter.columnID, predicate: filter.predicate, value: filter.value }) ?? words(filter.value),
})))
</script>

<template>
  <ul v-if="chips.length > 0" class="opus-tabular-filter-summary" :aria-label="messages.activeFilters">
    <li v-for="chip in chips" :key="chip.id" class="opus-tabular-filter-summary__item">
      <UIButton
        size="sm"
        variant="soft"
        :label="messages.removeFilter({ label: chip.label })"
        @click="dispatch({ type: 'remove-filter', id: chip.id })"
      >
        {{ messages.filterSummary({ label: chip.label, value: chip.text }) }}
        <template #trailing>
          <X />
        </template>
      </UIButton>
    </li>
    <li class="opus-tabular-filter-summary__item">
      <UIButton size="sm" variant="ghost" @click="dispatch({ type: 'clear-filters' })">
        {{ messages.clearFilters }}
      </UIButton>
    </li>
  </ul>
</template>

<style>
@layer opus.sectile {
  .opus-tabular-filter-summary {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--opus-space-xs);
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: var(--opus-font-size-body-sm);
  }

  .opus-tabular-filter-summary__item {
    display: inline-flex;
    min-inline-size: 0;
  }
}
</style>
