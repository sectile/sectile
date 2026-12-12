<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { createInternalLodgingTree, internalRegionQuery } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-tree-grid-expansion.vue'

const { resolve, initialView, query, defaultExpansion } = createInternalLodgingTree({
  query: internalRegionQuery('min', 'propertyType', 'property'),
  open: 'region',
  visible: ['roomType', 'nightlyRate', 'availableRooms'],
})

const example = useTemplateRef('example')
const expansion = ref<readonly string[]>(defaultExpansion)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UITabularExpandAll v-if="example?.tree" :controller="example.tree" />
    </template>
    <Example ref="example" v-model:expansion="expansion" :resolve :initial-view :query />
    <template #footer>
      <output aria-live="polite">펼친 그룹 {{ expansion.length }}개</output>
    </template>
  </InternalExample>
</template>
