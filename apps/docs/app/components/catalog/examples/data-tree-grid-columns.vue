<script setup lang="ts">
import { createInternalLodgingTree, internalRegionQuery } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-tree-grid-columns.vue'

// The schema sizes the columns: the room column is pinned and fits its content on request, the rating column takes the free space.
const { resolve, initialView, query, defaultExpansion } = createInternalLodgingTree({
  query: internalRegionQuery('min'),
  open: 'region',
  overrides: {
    roomType: { size: 220, minSize: 140, initialPin: 'start', autoSize: true },
    nightlyRate: { size: 130, minSize: 90, autoSize: true },
    availableRooms: { size: 120, minSize: 90 },
    rating: { grow: 1, minSize: 90 },
  },
})
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example :resolve :initial-view :query :default-expansion />
  </InternalExample>
</template>
