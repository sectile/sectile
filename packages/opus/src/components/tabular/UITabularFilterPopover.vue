<script setup lang="ts">
import type { TabularQueryValue } from '@sectile/tabular'
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTitle, PopoverTrigger } from '@sectile/vue/popover'
import { useColumnFilter } from '@sectile/vue/data-table'
import { computed, useTemplateRef, watchEffect, type ComponentPublicInstance } from 'vue'
import UITabularColumnAction from './UITabularColumnAction.vue'
import UITabularFilterControl from './UITabularFilterControl.vue'
import { withAnimatedOverlayPart } from '../overlay/overlay-part.motion'
import MountOnce from '../disclosure/MountOnce.vue'
import { defaultFilterPredicate, registerFilterButton, type TabularFilterController, type TabularFilterKind, type TabularFilterOption } from './tabular.query'

const FilterSurface = withAnimatedOverlayPart(PopoverContent, { frame: true })

import type { CalendarGranularity } from '../temporal/temporal.runtime'

const props = defineProps<{
  /** The name of the button and the panel, usually "Filter" with the column's name. */
  label: string
  /** The column's own name, which names the controls in the panel ("Due date start date"); defaults to `label`. */
  columnLabel?: string
  /** The Table, Grid or TreeGrid controller whose query holds the filter. */
  controller: TabularFilterController
  /** The column the filter applies to; it declares the `filter` capability. */
  column: string
  /** The predicate of the descriptor the panel writes. Defaults to the one that fits `kind`. */
  predicate?: string
  /** The descriptor's id; defaults to the column. */
  id?: string
  /** The default control the panel shows when no slot is given. */
  kind?: TabularFilterKind
  /** The unit a `date` calendar picks, or `year` for a `number` column of years; a day when absent. */
  granularity?: CalendarGranularity
  /** The choices of the `choice` and `multiple` controls. */
  options?: readonly TabularFilterOption[]
  unmountOnExit?: boolean
}>()

defineSlots<{
  /**
   * Replaces the default control. `setValue` writes the filter, `clear` removes it and `active` says whether the
   * column is filtered; the slot never decides how the rows are filtered.
   */
  default?(scope: {
    readonly value: TabularQueryValue | null
    setValue(value: TabularQueryValue | null): void
    clear(): void
    readonly active: boolean
  }): unknown
}>()

// Read once when the popover is made: a popover stands for one descriptor.
const kind = props.kind ?? 'text'
const options = computed(() => props.options ?? [])
const filter = useColumnFilter(props.controller, {
  id: props.id ?? props.column,
  predicate: props.predicate ?? defaultFilterPredicate[kind],
  columnID: props.column,
})
const active = computed(() => filter.value !== null)
const setValue = (value: TabularQueryValue | null) => { filter.value = value }
const clear = () => { filter.value = null }

// The filter summary of the same controller returns focus here once its last chip is gone.
const button = useTemplateRef<ComponentPublicInstance>('button')
// It registers again for another controller, and leaves when the popover does.
watchEffect(onCleanup => {
  const element = button.value?.$el
  if (element instanceof HTMLElement) onCleanup(registerFilterButton(props.controller, element))
}, { flush: 'post' })
</script>

<template>
  <PopoverRoot class="opus-tabular-filter-root" side="bottom" align="center" :side-offset="6" strategy="fixed"
    v-slot="state" auto-focus restore-focus :unmount-on-exit="unmountOnExit"
  >
    <PopoverTrigger as-child>
      <UITabularColumnAction ref="button" kind="filter" :label="label" :active="active" :data-opus-tabular-filter="column" />
    </PopoverTrigger>
    <PopoverPortal>
      <FilterSurface class="opus-tabular-filter-popover" :data-kind="kind" :data-granularity="granularity">
        <PopoverTitle class="opus-tabular-filter-popover__title">{{ label }}</PopoverTitle>
        <div class="opus-tabular-filter-popover__body">
          <MountOnce :ready="state.open">
            <slot :value="filter" :set-value="setValue" :clear="clear" :active="active">
              <UITabularFilterControl v-bind="{ controller, column, label: columnLabel ?? label, kind, options, ...granularity === undefined ? {} : { granularity }, ...predicate === undefined ? {} : { predicate }, ...id === undefined ? {} : { id } }" />
            </slot>
          </MountOnce>
        </div>
      </FilterSurface>
    </PopoverPortal>
  </PopoverRoot>
</template>

<style>
.opus-tabular-filter-root {
  display: flex;
}

.opus-tabular-filter-popover {
  --opus-popup-padding: var(--opus-space-sm);
  --opus-popup-radius: var(--opus-radius-md);

  inline-size: 16rem;
  max-inline-size: min(calc(100vw - 2rem), var(--sectile-position-available-width, 100vw));
  max-block-size: min(18rem, 70dvh, var(--sectile-position-available-height, 100dvh));
}

/* A date filter is a calendar, which needs its own width and the height of its weeks. */
.opus-tabular-filter-popover:is([data-kind="date"], [data-kind="number"][data-granularity]) {
  inline-size: fit-content;
  min-inline-size: 18rem;
  max-block-size: min(32rem, 90dvh, var(--sectile-position-available-height, 100dvh));
}

.opus-tabular-filter-popover:not([hidden]) > .opus-overlay-part-frame {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: var(--opus-space-xs);
  overflow: hidden;
}

.opus-tabular-filter-popover__title {
  margin: 0;
  padding-inline: var(--opus-space-sm);
  color: var(--opus-color-text);
  font-size: var(--opus-font-size-body-sm);
  font-weight: 650;
  overflow-wrap: anywhere;
}

.opus-tabular-filter-popover__body {
  min-inline-size: 0;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}

.opus-tabular-filter-popover__body :is(
  .opus-radio-group > .opus-radio-group__options[aria-orientation="vertical"],
  [data-scope="checkbox-group"][data-part="root"]
) {
  gap: var(--opus-space-2xs);
  inline-size: 100%;
  padding: 0;
  border: 0;
  background: transparent;

  > :is(.opus-choice, [data-scope="checkbox-group"][data-part="item"]) {
    justify-content: flex-start;
    inline-size: 100%;
    min-block-size: var(--opus-control-height-small);
    padding-block: var(--opus-space-xs);
    padding-inline: var(--opus-space-sm) var(--opus-space-lg);
    border-radius: var(--opus-radius-sm);
    font-size: var(--opus-font-size-body-sm);
    font-weight: 500;
    line-height: var(--opus-line-height-body);
    word-break: keep-all;
    overflow-wrap: anywhere;

    &[aria-checked="true"]:not(:disabled, [aria-disabled="true"], [aria-readonly="true"], [aria-readonly="true"] *) {
      background: var(--opus-color-selected);
    }

    &:focus-visible {
      outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
      outline-offset: var(--opus-focus-ring-offset);
    }

    :is(.opus-radio-group__ring, .opus-checkbox__box) {
      inline-size: 1rem;
      block-size: 1rem;
    }

    .opus-choice__label {
      font-weight: inherit;
    }
  }
}

.opus-tabular-filter-popover [data-part="filter-control"] {
  inline-size: 100%;
  margin: 0;
}
</style>
