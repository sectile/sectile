<script lang="ts">
export const count = 30;
</script>

<script setup lang="ts">
import { createDenseTrackGridLayout, createUniformExtentIndex, trackGridLayoutStrategy } from "@connextable/ui";

const ids = Array.from({ length: count * count }, (_, index) =>
  `${Math.floor(index / count) + 1}행 ${index % count + 1}열`,
);

const state = createDenseTrackGridLayout({
  rows: createUniformExtentIndex(count, { kind: "exact", value: 36 }),
  columns: createUniformExtentIndex(count, { kind: "exact", value: 96 }),
  ids,
});
</script>

<template>
  <div class="example-surface">
    <UIVirtualizer :default-state="state" :strategy="trackGridLayoutStrategy" role="region" tabindex="0" aria-label="행과 열 배치" v-slot="{ placements }">
      <UIVirtualizerSurface>
        <UIVirtualizerItem v-for="item in placements" :key="item.id" :placement="item" size="both">
          {{ item.id }}
        </UIVirtualizerItem>
      </UIVirtualizerSurface>
    </UIVirtualizer>
  </div>
</template>

<style scoped>
.example-surface {
  --example-surface-padding: var(--ui-space-sm);
  --example-surface-radius: var(--ui-radius-lg);
  --example-inner-radius: max(0px, calc(var(--example-surface-radius) - 1px - var(--example-surface-padding)));
  --ui-tabular-radius: var(--example-inner-radius);
  --ui-virtual-radius: var(--example-inner-radius);

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--example-surface-padding);
  min-inline-size: 0;
  padding: var(--example-surface-padding);
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--example-surface-radius);
  background: var(--ui-color-surface-readonly);
}

</style>
