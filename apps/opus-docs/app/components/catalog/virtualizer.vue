<script setup lang="ts">
import {
  createDenseTrackGridLayout,
  createUniformExtentIndex,
  trackGridLayoutStrategy,
} from "@connextable/ui";

const count = 30;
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
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <div class="example-surface">
      <UIVirtualizer :default-state="state" :strategy="trackGridLayoutStrategy" role="region" tabindex="0" aria-label="행과 열 배치" v-slot="{ placements }">
        <UIVirtualizerSurface>
          <UIVirtualizerItem v-for="item in placements" :key="item.id" :placement="item" size="both">
            {{ item.id }}
          </UIVirtualizerItem>
        </UIVirtualizerSurface>
      </UIVirtualizer>
    </div>
    <template #footer><output>{{ count }}행 × {{ count }}열</output></template>
  </PlaygroundExample>
</template>

<style scoped src="./example-surface.css" />
