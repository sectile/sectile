<script setup lang="ts">
import type { TabularQueryValue } from '@sectile/tabular'
import { RemoveIcon } from '../shared/icons'
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from '@sectile/vue/popover'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import UIButton from '../button/UIButton.vue'
import { withAnimatedOverlayPart } from '../overlay/overlay-part.motion'
import { useMessages } from '../shared/opus.messages'
import { filterButtonsOf, readFilters, type ActiveFilter, type TabularFilterController } from './tabular.query'
import { tabularMessages } from './tabular.messages'

const MoreSurface = withAnimatedOverlayPart(PopoverContent, { frame: true })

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

// The row keeps one line, so a filter never changes the height of what is above the table: the chips that fit
// stay, and the others are listed behind a "+N" button. Every chip is rendered, so each can be measured.
const shown = ref(Number.POSITIVE_INFINITY)
const hidden = computed(() => chips.value.slice(Math.min(shown.value, chips.value.length)))

function fit() {
  const row = list.value
  if (row === null) return
  const chipItems = Array.from(row.querySelectorAll<HTMLElement>('[data-chip]'))
  const clear = row.querySelector<HTMLElement>('[data-clear]')
  const more = row.querySelector<HTMLElement>('[data-more]')
  const gap = Number.parseFloat(row.ownerDocument.defaultView?.getComputedStyle(row).columnGap ?? '') || 0
  const width = (item: HTMLElement | null) => item === null ? 0 : item.offsetWidth
  const room = row.clientWidth - width(clear) - (clear === null ? 0 : gap)
  let count = chipItems.length
  const used = (n: number) => chipItems.slice(0, n).reduce((sum, item) => sum + width(item) + gap, 0) + (n < chipItems.length ? width(more) + gap : 0)
  while (count > 0 && used(count) - gap > room) count--
  shown.value = count
}

let observer: ResizeObserver | undefined
watch(list, row => {
  observer?.disconnect()
  if (row !== null && typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(fit)
    observer.observe(row)
  }
}, { flush: 'post' })
// A chip's text changes with its value, and chips come and go, so the row is measured again after each render.
watch(() => chips.value.map(chip => `${chip.id}:${chip.label}:${chip.text}`).join('|'), () => { shown.value = Number.POSITIVE_INFINITY; void nextTick(fit) }, { flush: 'post' })
onBeforeUnmount(() => observer?.disconnect())

/**
 * The button that took focus leaves with its chip, so focus moves on: to the chip that took its place, to the
 * clear button after the last chip, and, once no filter is left, to the filter button of the column it removed
 * (or the first one) of the same controller. Without a filter button nothing else is left to focus.
 */
async function removeAt(index: number | null) {
  const chip = index === null ? undefined : chips.value[index]
  dispatch(chip === undefined ? { type: 'clear-filters' } : { type: 'remove-filter', id: chip.id })
  await nextTick()
  const buttons = chips.value.length === 0 ? undefined : list.value?.querySelectorAll<HTMLElement>('li:not([data-overflow]) button')
  if (buttons !== undefined && buttons.length > 0) {
    buttons.item(Math.min(index ?? 0, buttons.length - 1)).focus()
    return
  }
  // Only the filter buttons registered for this controller: the page may place the summary anywhere and hold other tables.
  const triggers = filterButtonsOf(props.controller)
  const target = triggers.find(trigger => chip?.columnID != null && trigger.getAttribute('data-opus-tabular-filter') === chip.columnID) ?? triggers[0]
  if (target instanceof HTMLElement) target.focus()
}
</script>

<template>
  <ul v-if="chips.length > 0" ref="list" class="opus-tabular-filter-summary" :aria-label="messages.activeFilters">
    <li
      v-for="(chip, index) in chips" :key="chip.id" class="opus-tabular-filter-summary__item" data-chip
      :data-overflow="index >= shown ? '' : undefined"
    >
      <UIButton
        size="sm"
        variant="soft"
        :label="messages.removeFilter({ label: chip.label, value: chip.text })"
        @click="removeAt(index)"
      >
        {{ messages.filterSummary({ label: chip.label, value: chip.text }) }}
        <template #trailing>
          <RemoveIcon />
        </template>
      </UIButton>
    </li>
    <li class="opus-tabular-filter-summary__item" data-more :data-overflow="hidden.length === 0 ? '' : undefined">
      <PopoverRoot side="bottom" align="start" :side-offset="6" strategy="fixed" auto-focus restore-focus>
        <PopoverTrigger as-child>
          <UIButton size="sm" variant="soft" :label="messages.moreFilters(hidden.length)">+{{ hidden.length }}</UIButton>
        </PopoverTrigger>
        <PopoverPortal>
          <MoreSurface class="opus-tabular-filter-more" :aria-label="messages.activeFilters">
            <ul class="opus-tabular-filter-more__list">
              <li v-for="chip in hidden" :key="chip.id">
                <UIButton
                  size="sm"
                  variant="soft"
                  :label="messages.removeFilter({ label: chip.label, value: chip.text })"
                  @click="removeAt(chips.indexOf(chip))"
                >
                  {{ messages.filterSummary({ label: chip.label, value: chip.text }) }}
                  <template #trailing>
                    <RemoveIcon />
                  </template>
                </UIButton>
              </li>
            </ul>
          </MoreSurface>
        </PopoverPortal>
      </PopoverRoot>
    </li>
    <li class="opus-tabular-filter-summary__item" data-clear>
      <UIButton size="sm" variant="ghost" @click="removeAt(null)">
        {{ messages.clearFilters }}
      </UIButton>
    </li>
  </ul>
</template>

<style>
@layer opus.sectile {
  .opus-tabular-filter-summary {
    position: relative;
    display: flex;
    flex: 1 1 0;
    flex-wrap: nowrap;
    align-items: center;
    gap: var(--opus-space-xs);
    min-inline-size: 0;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: var(--opus-font-size-body-sm);
    overflow: hidden;
  }

  .opus-tabular-filter-summary__item {
    display: inline-flex;
    flex: 0 0 auto;
    min-inline-size: 0;
  }

  /* A chip that does not fit stays in the row, unseen, so it can still be measured. */
  .opus-tabular-filter-summary__item[data-overflow] {
    position: absolute;
    visibility: hidden;
    pointer-events: none;
  }

  .opus-tabular-filter-more {
    --opus-popup-padding: var(--opus-space-sm);

    inline-size: max-content;
    max-inline-size: min(24rem, calc(100vw - 2rem));
  }

  .opus-tabular-filter-more__list {
    display: grid;
    justify-items: start;
    gap: var(--opus-space-xs);
    margin: 0;
    padding: 0;
    list-style: none;
  }
}
</style>
