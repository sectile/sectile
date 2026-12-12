<script setup lang="ts">
import { createInternalLodgingTree } from '~/utils/internal-subject-resolver'
import Example from './sources/data-tree-grid.vue'

// The first region and its first property start open, so the screen shows a group, its properties and their rooms.
const { rooms, resolve, initialView, query, defaultExpansion } = createInternalLodgingTree()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example :resolve :initial-view :query :default-expansion />
    <template #footer>
      <output>객실 {{ rooms.length }}개, 숙소 {{ new Set(rooms.map(room => room.property)).size }}곳</output>
    </template>
  </InternalExample>
</template>
