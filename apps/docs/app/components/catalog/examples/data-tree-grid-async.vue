<script setup lang="ts">
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { createInternalLodgingTree, internalEmptyView, internalRegionQuery } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-tree-grid-async.vue'

const { resolve, initialView, query } = createInternalLodgingTree({ query: internalRegionQuery('min'), open: 'none', visible: ['roomType', 'nightlyRate', 'availableRooms'] })

// The harness answers like a server that takes its time: opening a region asks for its rooms and waits.
const harness = createInternalPreviewHarness(resolve, { settings: { delayMs: 2000 }, empty: internalEmptyView })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example :resolve="harness.read" :initial-view :query />
    <template #footer>
      <output aria-live="polite">{{ harness.counts.active > 0 ? '하위 행을 불러오는 중입니다' : `요청 ${harness.counts.started}번, 성공 ${harness.counts.succeeded}번` }}</output>
    </template>
  </InternalExample>
</template>
