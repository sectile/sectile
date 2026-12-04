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
  <div class="map-shortcuts" role="group" aria-label="창고 위치 바로가기">
    <UIButton size="sm" variant="outline" @click="locate(1)">입구</UIButton>
    <UIButton size="sm" variant="outline" @click="locate(4785)">선반 4785</UIButton>
  </div>
</template>

<style scoped>
.map-shortcuts {
  display: flex;
  flex-wrap: wrap;
  justify-content: end;
  gap: var(--ui-space-sm);
  margin-block-start: var(--ui-space-sm);
}
</style>
