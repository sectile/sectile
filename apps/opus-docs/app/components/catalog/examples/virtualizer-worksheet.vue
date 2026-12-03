<script setup lang="ts">
import {
  defineComponentHandlers,
  createDenseTrackGridLayout,
  createUniformExtentIndex,
  trackGridLayoutStrategy,
} from "@connextable/ui";
import { ref, useTemplateRef } from "vue";

const rows = 80;
const columns = 32;
const cells = Array.from({ length: rows * columns }, (_, index) => {
  const row = 1 + Math.floor(index / columns);
  const column = 1 + index % columns;
  return `${row}행 ${column}열`;
});
const target = cells[1399]!;
const current = ref("");
const worksheet = useTemplateRef<{ scrollTo(id: string, alignment: "center"): unknown }>("worksheet");
const state = createDenseTrackGridLayout({
  rows: createUniformExtentIndex(rows, { kind: "exact", value: 47 }),
  columns: createUniformExtentIndex(columns, { kind: "exact", value: 107 }),
  ids: cells,
});

const goToTargetHandlers = defineComponentHandlers("Button", {
  onClick() {
    current.value = target;
    worksheet.value?.scrollTo(target, "center");
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <div class="example-surface__bar">
      <UIButton size="sm" variant="outline" v-bind="goToTargetHandlers">
        {{ target }}로 이동
      </UIButton>
    </div>
    <UIVirtualizer ref="worksheet" :default-state="state" :strategy="trackGridLayoutStrategy"
      aria-label="정산 워크시트" v-slot="{ placements }">
      <UIVirtualizerSurface>
        <UIVirtualizerItem v-for="item in placements" :key="item.id" :placement="item" size="both"
          :data-ui-virtual-current="item.id === current || undefined">
          {{ item.id }}
        </UIVirtualizerItem>
      </UIVirtualizerSurface>
    </UIVirtualizer>
    <template #footer><output>{{ current ? `${current} 선택됨` : `${rows}행 × ${columns}열` }}</output></template>
  </PlaygroundExample>
</template>

<style scoped src="../example-surface.css" />
