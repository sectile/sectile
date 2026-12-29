<script setup lang="ts">
import { VirtualGrid, VirtualList, VirtualMasonry, VirtualSpatial } from '@sectile/opus'

const rows: readonly { readonly id: number; readonly text: string }[] = [{ id: 1, text: 'One' }]
const nodes = [{ id: 'a', x: 0, y: 0, width: 24, height: 24, text: 'One' }]
const nameless = [{ text: 'One' }]
const text = (value: string): string => value
</script>

<!-- What an item says by itself needs no function, and what it does not say is asked for. -->
<template>
  <VirtualList :items="rows" :item-size="40" :item-attributes="row => ({ title: row.text })">
    <template #item="{ value, id }">{{ text(value.text) }}{{ id.toFixed() }}</template>
  </VirtualList>
  <VirtualGrid :items="rows" :lanes="2" :item-size="40">
    <template #item="{ value, id }">{{ text(value.text) }}{{ id.toFixed() }}</template>
  </VirtualGrid>
  <VirtualMasonry :items="rows" :lanes="2" :estimate-item-size="row => row.text.length">
    <template #item="{ value, id }">{{ text(value.text) }}{{ id.toFixed() }}</template>
  </VirtualMasonry>
  <VirtualSpatial :items="nodes" :get-z-index="node => node.x">
    <template #item="{ value, id }">{{ text(value.text) }}{{ text(id) }}</template>
  </VirtualSpatial>
  <VirtualList :items="nameless" :get-id="item => item.text" :item-size="40">
    <template #item="{ id }">{{ text(id) }}</template>
  </VirtualList>
  <!-- @vue-expect-error Items without an ID need the function. -->
  <VirtualList :items="nameless" :item-size="40" />
  <!-- @vue-expect-error Items without a rectangle need the function. -->
  <VirtualSpatial :items="rows" />
</template>
