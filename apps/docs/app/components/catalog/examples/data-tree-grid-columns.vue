<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { createInternalLodgingTree, internalRegionQuery } from '~/utils/internal-subject-resolver'
import Example, { columns } from '../sources/data-tree-grid-columns.vue'

// The schema sizes the columns: the room column is pinned and fits its content on request, the rating column takes the free space.
const { resolve, initialView, query, defaultExpansion } = createInternalLodgingTree({
  query: internalRegionQuery('min'),
  open: 'region',
  visible: ['roomType', 'nightlyRate', 'availableRooms', 'rating'],
  overrides: {
    roomType: { size: 220, minSize: 140, initialPin: 'start', autoSize: true },
    nightlyRate: { size: 130, minSize: 100, autoSize: true },
    capacity: { size: 110, minSize: 90, initialVisible: false },
    availableRooms: { size: 120, minSize: 100 },
    occupancy: { size: 110, minSize: 90, initialVisible: false },
    rating: { grow: 1, minSize: 90 },
  },
})

const example = useTemplateRef('example')
const labels = new Map<string, string>([['roomType', '지역, 숙소, 객실'], ...columns.map(({ id, label }): [string, string] => [id, label])])
const order = ref<readonly string[]>([])
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UITabularColumnVisibility v-if="example?.tree" :controller="example.tree" :columns />
    </template>
    <Example ref="example" v-model:order="order" :resolve :initial-view :query :default-expansion />
    <template #footer>
      <output aria-live="polite">열 순서: {{ order.map(id => labels.get(id)).join(' > ') }}</output>
    </template>
  </InternalExample>
</template>
