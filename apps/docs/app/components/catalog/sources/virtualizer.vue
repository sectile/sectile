<script lang="ts">
export const count = 30
</script>

<script setup lang="ts">
import { createDenseTrackGridLayout, createUniformExtentIndex, trackGridLayoutStrategy } from '@sectile/opus'

const ids = Array.from({ length: count * count }, (_, index) =>
  `${Math.floor(index / count) + 1}행 ${index % count + 1}열`,
)

const state = createDenseTrackGridLayout({
  rows: createUniformExtentIndex(count, { kind: 'exact', value: 36 }),
  columns: createUniformExtentIndex(count, { kind: 'exact', value: 96 }),
  ids,
})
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
  --example-surface-padding: var(--opus-space-sm);
  --example-surface-radius: var(--opus-radius-lg);

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--example-surface-padding);
  min-inline-size: 0;
  padding: var(--example-surface-padding);
  border: 1px solid var(--opus-color-divider);
  border-radius: var(--example-surface-radius);
  background: var(--opus-color-surface-readonly);
}

</style>
