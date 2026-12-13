<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { createInternalLodgingTree, internalEmptyView, internalRegionQuery } from '~/utils/internal-subject-resolver'
import Example, { statusLabels, type TreeStatus } from '../sources/data-tree-grid-async.vue'

const { resolve, initialView, query } = createInternalLodgingTree({ query: internalRegionQuery('min'), open: 'none', visible: ['roomType', 'nightlyRate', 'availableRooms'] })

// The harness answers like a server that takes its time: opening a region asks for its rooms and waits.
const harness = createInternalPreviewHarness(resolve, { settings: { delayMs: 2000 }, empty: internalEmptyView })
const status = ref<TreeStatus>('not-loaded')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:status="status" :resolve="harness.read" :initial-view :query />
    <template #footer>
      <output aria-live="polite" :data-status="status">{{ statusLabels[status] }}</output>
    </template>
  </InternalExample>
</template>
