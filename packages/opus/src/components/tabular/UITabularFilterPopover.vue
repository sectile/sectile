<script setup lang="ts">
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTitle, PopoverTrigger } from "@sectile/vue/popover";
import UITabularColumnAction from "./UITabularColumnAction.vue";
import { withAnimatedOverlayPart } from "../catalog/overlay-motion-part";
import MountOnce from "../disclosure/MountOnce.vue";

const FilterSurface = withAnimatedOverlayPart(PopoverContent, { frame: true });

defineProps<{ label: string; value?: string; unmountOnExit?: boolean }>();
defineSlots<{ default?(scope: { value: string }): unknown }>();
</script>

<template>
  <PopoverRoot class="ui-tabular-filter-root" side="bottom" align="start" :side-offset="6" strategy="fixed"
    v-slot="state" auto-focus restore-focus :unmount-on-exit="unmountOnExit"
  >
    <PopoverTrigger as-child>
      <UITabularColumnAction kind="filter" :label="label" :active="Boolean(value)" />
    </PopoverTrigger>
    <PopoverPortal>
      <FilterSurface class="ui-tabular-filter-popover">
        <PopoverTitle class="ui-tabular-filter-popover__title">{{ label }}</PopoverTitle>
        <MountOnce :ready="state.open"><slot :value="value ?? ''" /></MountOnce>
      </FilterSurface>
    </PopoverPortal>
  </PopoverRoot>
</template>

<style>
.ui-tabular-filter-root {
  display: flex;
}

.ui-tabular-filter-popover {
  inline-size: 15rem;
}

.ui-tabular-filter-popover:not([hidden]) > .ui-overlay-part-frame {
  display: grid;
  gap: var(--ui-space-sm);
}

.ui-tabular-filter-popover__title {
  margin: 0;
  color: var(--ui-color-text);
  font-size: var(--ui-font-size-body-sm);
  font-weight: 650;
}

.ui-tabular-filter-popover [data-part="filter-control"] {
  inline-size: 100%;
  margin: 0;
}
</style>
