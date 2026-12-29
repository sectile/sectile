<script setup lang="ts">
import { VirtualGrid } from '@sectile/vue/virtual/grid'
import { VirtualList } from '@sectile/vue/virtual/list'
import { VirtualMasonry } from '@sectile/vue/virtual/masonry'
import { VirtualSpatial } from '@sectile/vue/virtual/spatial'

const rows: readonly { readonly id: number; readonly text: string }[] = [{ id: 1, text: 'One' }]
const words: readonly string[] = ['One']
const nodes = [{ id: 'a', x: 0, y: 0, width: 24, height: 24, text: 'One' }]
const nameless = [{ text: 'One' }]
const fixed = { kind: 'fixed', extent: 40 } as const
const lanes = { kind: 'fixed', count: 2 } as const
const text = (value: string): string => value
</script>

<!-- What an item says by itself needs no function, and what it does not say is asked for. -->
<template>
  <VirtualList :items="rows" :size-policy="fixed">
    <template #item="{ value, id }">{{ text(value.text) }}{{ id.toFixed() }}</template>
  </VirtualList>
  <VirtualList :items="words" :size-policy="fixed">
    <template #item="{ value, id }">{{ text(value) }}{{ text(id) }}</template>
  </VirtualList>
  <VirtualGrid :items="rows" :size-policy="fixed" :lane-policy="lanes">
    <template #item="{ value, id }">{{ text(value.text) }}{{ id.toFixed() }}</template>
  </VirtualGrid>
  <VirtualMasonry :items="rows" :size-policy="fixed" :lane-policy="lanes">
    <template #item="{ value, id }">{{ text(value.text) }}{{ id.toFixed() }}</template>
  </VirtualMasonry>
  <VirtualSpatial :items="nodes">
    <template #item="{ value, id }">{{ text(value.text) }}{{ text(id) }}</template>
  </VirtualSpatial>
  <VirtualSpatial :items="rows" :get-rect="(row, index) => ({ x: row.id, y: index * 24, width: 24, height: 24 })" />
  <VirtualList :items="nameless" :get-id="item => item.text" :size-policy="fixed">
    <template #item="{ value, id }">{{ text(value.text) }}{{ text(id) }}</template>
  </VirtualList>
  <!-- @vue-expect-error Items without an ID need the function. -->
  <VirtualList :items="nameless" :size-policy="fixed" />
  <!-- @vue-expect-error Items without a rectangle need the function. -->
  <VirtualSpatial :items="rows" />
</template>
