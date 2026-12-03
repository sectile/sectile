<script setup lang="ts">
import { computed, ref } from "vue";
import {
  createDenseTrackGridLayout,
  createUniformExtentIndex,
  trackGridLayoutStrategy,
  useComponentTransition,
} from "@connextable/ui";

const columns = 24;
const rows = 120;
const ids = Array.from({ length: rows * columns }, (_, index) => index);
const state = createDenseTrackGridLayout({
  rows: createUniformExtentIndex(rows, { kind: "exact", value: 40 }),
  columns: createUniformExtentIndex(columns, { kind: "exact", value: 112 }),
  ids,
});
const overscan = ref(false);
const { latest, transition } = useComponentTransition("Virtualizer", "plan");
const counts = computed(() => {
  const placements = latest.value?.current.placements ?? [];
  return {
    visible: placements.filter(item => item.visible).length,
    mounted: placements.length,
  };
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="overscan" variant="outline" size="sm" label="준비 범위 확장" />
    </template>
    <UIVirtualizer :default-state="state" :strategy="trackGridLayoutStrategy"
      :overscan="overscan ? 160 : 0" aria-label="버퍼 범위를 비교하는 좌석 배치" :transition v-slot="{ placements }">
      <UIVirtualizerSurface>
        <UIVirtualizerItem v-for="item in placements" :key="item.id" :placement="item" size="both">
          R{{ Math.floor(Number(item.id) / columns) + 1 }} C{{ Number(item.id) % columns + 1 }}
        </UIVirtualizerItem>
      </UIVirtualizerSurface>
    </UIVirtualizer>
    <template #footer>
      <output>보이는 셀 {{ counts.visible }}개, 준비한 셀 {{ counts.mounted }}개</output>
    </template>
  </PlaygroundExample>
</template>
