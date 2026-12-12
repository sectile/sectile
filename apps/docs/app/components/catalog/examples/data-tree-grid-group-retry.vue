<script setup lang="ts">
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { createInternalLodgingTree, internalEmptyView, internalRegionQuery } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-tree-grid-group-retry.vue'

const { resolve, initialView, query } = createInternalLodgingTree({ query: internalRegionQuery('min'), open: 'none', visible: ['roomType', 'nightlyRate', 'availableRooms'] })

// The next region a person opens fails once. The request fails as a whole, so the groups keep the rows of the last good answer.
const harness = createInternalPreviewHarness(resolve, { settings: { delayMs: 600, failure: 'next' }, empty: internalEmptyView })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="harness.failNext()">다음 요청 실패시키기</UIButton>
      <InternalPreviewControls :harness />
    </template>
    <Example :resolve="harness.read" :initial-view :query />
    <template #footer>
      <output aria-live="polite">요청 {{ harness.counts.started }}번, 성공 {{ harness.counts.succeeded }}번, 실패 {{ harness.counts.failed }}번</output>
    </template>
  </InternalExample>
</template>
