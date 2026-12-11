<script setup lang="ts">
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTitle, PopoverTrigger } from '@sectile/vue/popover'
import UITabularColumnAction from './UITabularColumnAction.vue'
import { withAnimatedOverlayPart } from '../overlay/overlay-part.motion'
import MountOnce from '../disclosure/MountOnce.vue'

const FilterSurface = withAnimatedOverlayPart(PopoverContent, { frame: true })

defineProps<{ label: string; value?: string; unmountOnExit?: boolean }>()
defineSlots<{ default?(scope: { value: string }): unknown }>()
</script>

<template>
  <PopoverRoot class="opus-tabular-filter-root" side="bottom" align="center" :side-offset="6" strategy="fixed"
    v-slot="state" auto-focus restore-focus :unmount-on-exit="unmountOnExit"
  >
    <PopoverTrigger as-child>
      <UITabularColumnAction kind="filter" :label="label" :active="Boolean(value)" />
    </PopoverTrigger>
    <PopoverPortal>
      <FilterSurface class="opus-tabular-filter-popover">
        <PopoverTitle class="opus-tabular-filter-popover__title">{{ label }}</PopoverTitle>
        <div class="opus-tabular-filter-popover__body">
          <MountOnce :ready="state.open"><slot :value="value ?? ''" /></MountOnce>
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
