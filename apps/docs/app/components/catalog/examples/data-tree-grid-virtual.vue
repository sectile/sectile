<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLodgingRooms } from '~/data/internal-subjects'
import Example, { type InventoryRow } from '../sources/data-tree-grid-virtual.vue'

// Four thousand properties and their rooms, one group per property.
const rooms = createInternalLodgingRooms(4000)
const properties: { id: string; name: string; region: string; rooms: typeof rooms }[] = []
for (const room of rooms) {
  const last = properties.at(-1)
  if (last && last.name === room.property) last.rooms = [...last.rooms, room]
  else properties.push({ id: `property-${properties.length + 1}`, name: room.property, region: room.region, rooms: [room] })
}

const number = new Intl.NumberFormat('ko-KR')

function visibleRows(expansion: readonly string[]): InventoryRow[] {
  const open = new Set(expansion)
  const rows: InventoryRow[] = []
  for (const property of properties) {
    const expanded = open.has(property.id)
    rows.push({ kind: 'group', id: property.id, parentGroupID: null, depth: 0, expanded, cells: { name: property.name, summary: `${property.region}, 객실 ${property.rooms.length}개` } })
    if (!expanded) continue
    for (const room of property.rooms) {
      rows.push({ kind: 'leaf', id: room.id, parentGroupID: property.id, depth: 1, cells: { name: room.roomType, summary: `${number.format(room.nightlyRate)}원, 잔여 ${room.availableRooms}실` } })
    }
  }
  return rows
}

const rowCount = ref(0)
const position = ref(0)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISlider label="스크롤 위치" size="sm" min="0" max="100" step="1" :model-value="String(position)" @update:model-value="value => { position = Number(value) }" />
    </template>
    <Example v-model:row-count="rowCount" v-model:position="position" :visible-rows :room-count="rooms.length" :default-expansion="['property-1', 'property-2', 'property-1500']" />
    <template #footer>
      <output>숙소 {{ number.format(properties.length) }}곳, 객실 {{ number.format(rooms.length) }}개 중 {{ rowCount }}개 항목 렌더링, 스크롤 위치 {{ position }}%</output>
    </template>
  </InternalExample>
</template>
