<script lang="ts">
export const stationCount = 96
</script>

<script setup lang="ts">
import { computed } from 'vue'

const rooms = ['전기실', '기계실', '공조실', '서버실', '방재실', '창고', '탕비실', '회의실', '휴게실', '문서고', '사무실', '화장실']

// Eight floors of the same twelve rooms, inspected floor by floor.
const stations = Array.from({ length: stationCount }, (_, index) => ({
  id: index + 1,
  name: `${Math.floor(index / rooms.length) + 1}층 ${rooms[index % rooms.length]}`,
}))

const { compact = false } = defineProps<{ compact?: boolean }>()

const position = computed(() => {
  const columns = compact ? 4 : 8
  return (station: typeof stations[number]) => {
    const index = station.id - 1
    return { x: 8 + index % columns * 122, y: 8 + Math.floor(index / columns) * 59, width: 114, height: 51 }
  }
})

function itemAttributes(station: typeof stations[number]) {
  return { 'data-opus-virtual-current': station.id % 11 === 0 || undefined }
}
</script>

<template>
  <UIVirtualSpatial :items="stations" :get-i-d="station => station.id" :get-rect="position"
    :initial-viewport="{ x: 0, y: 0, width: 724, height: 286 }"
    :item-attributes="itemAttributes"
    size-ownership="declared" data-opus-virtual-layout-motion aria-label="점검 구역 배치도">
    <template #item="{ value }">{{ value.name }}</template>
  </UIVirtualSpatial>
</template>
