<script setup lang="ts">
import { watch } from "vue";
import { createDenseTrackGridLayout, createUniformExtentIndex, trackGridLayoutStrategy, useComponentTransition } from "@connextable/ui";

const counts = defineModel<{ visible: number; mounted: number }>("counts", { default: () => ({ visible: 0, mounted: 0 }) });

const { latest, transition } = useComponentTransition("Virtualizer", "plan");

watch(latest, change => {
  const placements = change?.current.placements ?? [];
  counts.value = { visible: placements.filter(item => item.visible).length, mounted: placements.length };
});

const columns = 24;

const rows = 120;

const ids = Array.from({ length: rows * columns }, (_, index) => index);

const state = createDenseTrackGridLayout({
  rows: createUniformExtentIndex(rows, { kind: "exact", value: 40 }),
  columns: createUniformExtentIndex(columns, { kind: "exact", value: 112 }),
  ids,
});

const overscan = defineModel<boolean>("overscan", { default: false });
</script>

<template>
  <UIVirtualizer :default-state="state" :strategy="trackGridLayoutStrategy"
    :overscan="overscan ? 160 : 0" aria-label="버퍼 범위를 비교하는 좌석 배치" :transition v-slot="{ placements }">
    <UIVirtualizerSurface>
      <UIVirtualizerItem v-for="item in placements" :key="item.id" :placement="item" size="both">
        R{{ Math.floor(Number(item.id) / columns) + 1 }} C{{ Number(item.id) % columns + 1 }}
      </UIVirtualizerItem>
    </UIVirtualizerSurface>
  </UIVirtualizer>
</template>
