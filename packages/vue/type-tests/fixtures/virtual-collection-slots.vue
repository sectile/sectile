<script setup lang="ts">
import { VirtualList } from '@sectile/vue/virtual/list'
import { VirtualGrid } from '@sectile/vue/virtual/grid'
import { VirtualMasonry } from '@sectile/vue/virtual/masonry'
import { VirtualSpatial } from '@sectile/vue/virtual/spatial'

const rows: readonly { readonly id: number; readonly text: string }[] = [{ id: 1, text: 'One' }]
const text = (value: string): string => value
</script>

<!-- The templates of the guide: functions written in place, and slots that read the values. -->
<template>
  <VirtualList :items="rows" :get-i-d="row => row.id" :size-policy="{ kind: 'fixed', extent: 40 }">
    <template #item="{ value: row, id }">{{ text(row.text) }}{{ id.toFixed() }}</template>
  </VirtualList>
  <VirtualGrid :items="rows" :get-i-d="row => row.id" :size-policy="{ kind: 'measured' }" :lane-policy="{ kind: 'fixed', count: 2 }">
    <template #item="{ value: row, column }">{{ text(row.text) }}{{ column.toFixed() }}</template>
  </VirtualGrid>
  <VirtualMasonry :items="rows" :get-i-d="row => row.id" :size-policy="{ kind: 'measured' }" :lane-policy="{ kind: 'responsive', minExtent: 180, maxCount: 4, gap: 12 }">
    <template #item="{ value: row, lane }">{{ text(row.text) }}{{ lane.toFixed() }}</template>
  </VirtualMasonry>
  <VirtualSpatial
    :items="rows"
    :get-i-d="row => row.id"
    :get-rect="(row, index) => ({ x: row.text.length, y: index * 24, width: 24, height: 24 })"
    size-ownership="declared"
  >
    <template #item="{ value: row, zIndex }">{{ text(row.text) }}{{ zIndex.toFixed() }}</template>
  </VirtualSpatial>
</template>
