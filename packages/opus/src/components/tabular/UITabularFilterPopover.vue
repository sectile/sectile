<script setup lang="ts">
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTitle, PopoverTrigger, type PopoverRootExpose } from "@sectile/vue/popover";
import { useTemplateRef } from "vue";
import UITabularColumnAction from "./UITabularColumnAction.vue";
import { withAnimatedOverlayPart } from "../overlay/overlay-motion-part";
import MountOnce from "../disclosure/MountOnce.vue";

const FilterSurface = withAnimatedOverlayPart(PopoverContent, { frame: true });

defineProps<{ label: string; value?: string; unmountOnExit?: boolean }>();
defineSlots<{ default?(scope: { value: string }): unknown }>();

const popover = useTemplateRef<PopoverRootExpose>("popover");

function dismissRadioFilter(event: KeyboardEvent) {
  const target = event.target;
  if (event.defaultPrevented || event.isComposing || !(target instanceof Element) || !target.closest(".ui-radio-group__options")) return;

  // Sectile's radio group handles Escape as a clear before the popover can dismiss.
  event.preventDefault();
  popover.value?.requestClose();
}
</script>

<template>
  <PopoverRoot ref="popover" class="ui-tabular-filter-root" side="bottom" align="center" :side-offset="6" strategy="fixed"
    v-slot="state" auto-focus restore-focus :unmount-on-exit="unmountOnExit"
  >
    <PopoverTrigger as-child>
      <UITabularColumnAction kind="filter" :label="label" :active="Boolean(value)" />
    </PopoverTrigger>
    <PopoverPortal>
      <FilterSurface class="ui-tabular-filter-popover">
        <PopoverTitle class="ui-tabular-filter-popover__title">{{ label }}</PopoverTitle>
        <div class="ui-tabular-filter-popover__body" @keydown.esc.capture="dismissRadioFilter">
          <MountOnce :ready="state.open"><slot :value="value ?? ''" /></MountOnce>
        </div>
      </FilterSurface>
    </PopoverPortal>
  </PopoverRoot>
</template>

<style>
.ui-tabular-filter-root {
  display: flex;
}

.ui-tabular-filter-popover {
  --ui-popup-padding: var(--ui-space-sm);
  --ui-popup-radius: var(--ui-radius-md);

  inline-size: 16rem;
  max-inline-size: min(calc(100vw - 2rem), var(--sectile-position-available-width, 100vw));
  max-block-size: min(18rem, 70dvh, var(--sectile-position-available-height, 100dvh));
}

.ui-tabular-filter-popover:not([hidden]) > .ui-overlay-part-frame {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: var(--ui-space-xs);
  overflow: hidden;
}

.ui-tabular-filter-popover__title {
  margin: 0;
  padding-inline: var(--ui-space-sm);
  color: var(--ui-color-text);
  font-size: var(--ui-font-size-body-sm);
  font-weight: 650;
  overflow-wrap: anywhere;
}

.ui-tabular-filter-popover__body {
  min-inline-size: 0;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}

.ui-tabular-filter-popover__body :is(
  .ui-radio-group > .ui-radio-group__options[aria-orientation="vertical"],
  [data-scope="checkbox-group"][data-part="root"]
) {
  gap: var(--ui-space-2xs);
  inline-size: 100%;
  padding: 0;
  border: 0;
  background: transparent;

  > :is(.ui-choice, [data-scope="checkbox-group"][data-part="item"]) {
    justify-content: flex-start;
    inline-size: 100%;
    min-block-size: var(--ui-control-height-small);
    padding-block: var(--ui-space-xs);
    padding-inline: var(--ui-space-sm) var(--ui-space-lg);
    border-radius: var(--ui-radius-sm);
    font-size: var(--ui-font-size-body-sm);
    font-weight: 500;
    line-height: var(--ui-line-height-body);
    word-break: keep-all;
    overflow-wrap: anywhere;

    &[aria-checked="true"]:not(:disabled, [aria-disabled="true"], [aria-readonly="true"], [aria-readonly="true"] *) {
      background: var(--ui-color-selected);
    }

    &:focus-visible {
      outline: var(--ui-focus-ring-width) solid var(--ui-color-focus);
      outline-offset: var(--ui-focus-ring-offset);
    }

    :is(.ui-radio-group__ring, .ui-checkbox__box) {
      inline-size: 1rem;
      block-size: 1rem;
    }

    .ui-choice__label {
      font-weight: inherit;
    }
  }
}

.ui-tabular-filter-popover [data-part="filter-control"] {
  inline-size: 100%;
  margin: 0;
}
</style>
