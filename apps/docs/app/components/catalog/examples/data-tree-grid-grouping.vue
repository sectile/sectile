<script setup lang="ts">
import { createInternalLodgingTree } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-tree-grid-grouping.vue'

// The inventory starts grouped by property type, with the free rooms summed on each group row.
const { resolve, initialView, query, defaultExpansion } = createInternalLodgingTree({
  query: {
    sort: [], filters: [], pivots: [],
    groups: [{ id: 'propertyType', columnID: 'propertyType', policy: 'equals' }],
    aggregates: [{ id: 'rooms', columnID: 'availableRooms', policy: 'sum' }],
  },
  open: 'region',
  visible: ['region', 'propertyType', 'property', 'roomType', 'availableRooms'],
})
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example :resolve :initial-view :query :default-expansion />
  </InternalExample>
</template>
