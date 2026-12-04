<script setup lang="ts">
import { useTemplateRef } from "vue";

const map = useTemplateRef("map");

const current = defineModel<number>("current");

const bins = Array.from({ length: 6000 }, (_, index) => ({
  id: index + 1,
  x: 8 + (index % 100) * 89,
  y: 8 + Math.floor(index / 100) * 54,
  width: 81,
  height: 46,
}));

function locate(id: number) {
  const result = map.value?.scrollToID(id, "center");
  if (result?.ok) current.value = id;
}
</script>

<template>
  <UIVirtualSpatial ref="map" :items="bins" :get-i-d="bin => bin.id" :get-rect="bin => bin"
    :item-attributes="bin => ({ 'data-ui-virtual-current': bin.id === current || undefined })"
    size-ownership="declared" aria-label="창고 선반 좌표">
    <template #item="{ id }">선반 {{ id }}</template>
  </UIVirtualSpatial>
  <div class="example-actions example-actions--footer">
    <UIButton size="sm" variant="outline" @click="locate(1)">입구</UIButton>
    <UIButton size="sm" variant="outline" @click="locate(4785)">선반 4785</UIButton>
  </div>
</template>

<style scoped>
.example-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--ui-space-sm);
}

.example-actions--footer {
  min-block-size: var(--ui-control-height-small);
  padding-block-start: var(--ui-space-sm);
  border-block-start: 1px solid var(--ui-color-divider);
}

:where(table, [role="table"], [role="grid"], [role="treegrid"], [data-ui-tabular-scroll]) + .example-actions--footer {
  margin-block-start: var(--ui-space-sm);
}

.example-actions--footer > output {
  flex: 1 1 12rem;
  min-inline-size: 0;
  margin: 0;
  padding: 0;
  border: 0;
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-body-sm);
  font-variant-numeric: tabular-nums;
}
</style>
