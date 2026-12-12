<script setup lang="ts">
import { createInternalLodgingTree } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-tree-grid-keyboard-map.vue'

const { resolve, initialView, query, defaultExpansion } = createInternalLodgingTree({ open: 'region', visible: ['roomType', 'nightlyRate', 'availableRooms'] })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example :resolve :initial-view :query :default-expansion />
  </InternalExample>
</template>
