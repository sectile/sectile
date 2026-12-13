<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { createInternalLodgingTree } from '~/utils/internal-subject-resolver'
import Example, { labels } from '../sources/data-tree-grid-grouping.vue'

// The inventory starts grouped by property type, with the free rooms summed on each group row.
const { resolve, initialView, query, defaultExpansion } = createInternalLodgingTree({
  query: {
    sort: [], filters: [], pivots: [],
    groups: [{ id: 'propertyType', columnID: 'propertyType', policy: 'equals' }],
    aggregates: [{ id: 'rooms', columnID: 'availableRooms', policy: 'sum' }],
  },
  open: 'region',
  visible: ['region', 'propertyType', 'property', 'roomType', 'availableRooms'],
  // The property column holds the expand buttons, so it stays first.
  overrides: { property: { initialPin: 'start' } },
})

const example = useTemplateRef('example')
const groups = computed(() => example.value?.tree.snapshot.value.tabular.state.query.groups ?? [])

// Every column has a menu with a hide item, so the toolbar lists them all to bring a hidden one back.
const columns = Object.entries(labels).map(([id, label]) => ({ id, label }))
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UITabularGroupPath v-if="example?.tree" :groups :controller="example.tree" :labels />
      <UITabularColumnVisibility v-if="example?.tree" :controller="example.tree" :columns />
    </template>
    <Example ref="example" :resolve :initial-view :query :default-expansion />
    <template #footer>
      <output aria-live="polite">{{ groups.length ? `묶은 열: ${groups.map(group => (labels as Record<string, string>)[group.columnID]).join(', ')}` : '묶은 열이 없습니다' }}</output>
    </template>
  </InternalExample>
</template>
