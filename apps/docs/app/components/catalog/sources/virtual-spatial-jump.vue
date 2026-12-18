<script lang="ts">
// Six zones of ten aisles with 100 shelves each; the code reads zone, aisle and shelf.
export function binCode(id: number) {
  const index = id - 1
  const line = Math.floor(index / 100)
  return `${'ABCDEF'[Math.floor(line / 10)]}${String(line % 10 + 1).padStart(2, '0')}-${String(index % 100 + 1).padStart(3, '0')}`
}
</script>

<script setup lang="ts">
import { useTemplateRef } from 'vue'

const map = useTemplateRef('map')

const current = defineModel<number>('current')

const bins = Array.from({ length: 6000 }, (_, index) => ({
  id: index + 1,
  x: 8 + (index % 100) * 89,
  y: 8 + Math.floor(index / 100) * 54,
  width: 81,
  height: 46,
}))

function locate(id: number) {
  const result = map.value?.scrollToID(id, 'center')
  if (result?.ok) current.value = id
}
</script>

<template>
  <UIVirtualSpatial ref="map" :items="bins" :get-i-d="bin => bin.id" :get-rect="bin => bin"
    :initial-viewport="{ x: 0, y: 0, width: 724, height: 286 }"
    :item-attributes="bin => ({ 'data-opus-virtual-current': bin.id === current || undefined })"
    size-ownership="declared" aria-label="창고 선반 좌표">
    <template #item="{ id }">{{ binCode(Number(id)) }}</template>
  </UIVirtualSpatial>
  <div class="map-shortcuts" role="group" aria-label="창고 위치 바로가기">
    <UIButton size="sm" variant="outline" @click="locate(1)">입구</UIButton>
    <UIButton size="sm" variant="outline" @click="locate(4785)">선반 {{ binCode(4785) }}</UIButton>
  </div>
</template>

<style scoped>
.map-shortcuts {
  display: flex;
  flex-wrap: wrap;
  gap: var(--opus-space-sm);
  margin-block-start: var(--opus-space-sm);
}
</style>
