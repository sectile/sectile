<script setup lang="ts">
import { createTabularSource } from '@sectile/opus'
import { ref } from 'vue'
import { createInternalLibraryTitles } from '~/data/internal-subjects'
import { createInternalPreviewHarness, internalLeafRows, internalPreviewAccess } from '~/utils/internal-preview-harness'
import Example, { loadedPage } from '../sources/data-table-cursor-pages.vue'

const rows = internalLeafRows(createInternalLibraryTitles(47))

// This server cannot count: it reports whether a next page exists and the cursors of the neighbors.
const harness = createInternalPreviewHarness((request: Parameters<typeof internalPreviewAccess>[1]) => internalPreviewAccess(rows, request, { total: 'unknown', cursors: true }), {
  settings: { delayMs: 600 },
})
const source = createTabularSource({
  columns: [{ id: 'callNumber' }, { id: 'title' }],
  source: { read: harness.read },
})

const page = ref<number>()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:page="page" :source />
    <template #footer>
      <output aria-live="polite">{{ loadedPage(page) }}, 전체 권수는 모름</output>
    </template>
  </InternalExample>
</template>
