<script setup lang="ts">
import type { TabularQueryValue } from '@sectile/tabular'
import { X } from '@lucide/vue'
import { computed, nextTick, ref } from 'vue'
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
  columnID: filter.columnID,
  label: nameOf(filter),
  text: props.format?.({ columnID: filter.columnID, predicate: filter.predicate, value: filter.value }) ?? words(filter.value),
})))

const list = ref<HTMLElement | null>(null)

/**
 * The button that took focus leaves with its chip, so focus moves on: to the chip that took its place, to the
 * clear button after the last chip, and, once no filter is left, to the filter button of the column it removed
 * (or the first one), which sits in the same table. Without a filter button nothing else is left to focus.
 */
async function removeAt(index: number | null) {
  const chip = index === null ? undefined : chips.value[index]
  const toolbar = list.value?.closest('.opus-tabular-toolbar') ?? null
  // A table renders its toolbar right before its own scroll region, and the table may share its parent with
  // others, so the filter buttons are looked up in that region; a toolbar of another layout keeps its parent, and
  // a summary a page placed beside a table built from parts, with no toolbar around it, looks in its own parent.
  const next = toolbar?.nextElementSibling ?? null
  const scope = next?.hasAttribute('data-opus-tabular-scroll') ? next : (toolbar ?? list.value)?.parentElement ?? null
  dispatch(chip === undefined ? { type: 'clear-filters' } : { type: 'remove-filter', id: chip.id })
  await nextTick()
  const buttons = list.value?.querySelectorAll('button')
  if (buttons !== undefined && buttons.length > 0) {
    buttons.item(Math.min(index ?? 0, buttons.length - 1)).focus()
    return
  }
  const triggers = Array.from(scope?.querySelectorAll('[data-opus-tabular-filter]') ?? [])
  const target = triggers.find(trigger => chip?.columnID != null && trigger.getAttribute('data-opus-tabular-filter') === chip.columnID) ?? triggers[0]
  if (target instanceof HTMLElement) target.focus()
}
</script>

<template>
  <ul v-if="chips.length > 0" ref="list" class="opus-tabular-filter-summary" :aria-label="messages.activeFilters">
    <li v-for="(chip, index) in chips" :key="chip.id" class="opus-tabular-filter-summary__item">
      <UIButton
        size="sm"
        variant="soft"
        :label="messages.removeFilter({ label: chip.label, value: chip.text })"
        @click="removeAt(index)"
      >
        {{ messages.filterSummary({ label: chip.label, value: chip.text }) }}
        <template #trailing>
          <X />
        </template>
      </UIButton>
    </li>
    <li class="opus-tabular-filter-summary__item">
      <UIButton size="sm" variant="ghost" @click="removeAt(null)">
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
