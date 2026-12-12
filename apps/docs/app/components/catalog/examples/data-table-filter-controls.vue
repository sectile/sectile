<script setup lang="ts">
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { createInternalFlatView, internalEmptyView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-table-filter-controls.vue'

const { resolve, initialView } = createInternalFlatView(createInternalLibraryTitles(), internalLibraryColumns, {
  visible: ['title', 'category', 'status', 'publishedYear', 'dueDate'],
  access: { kind: 'page', page: 1, itemsPerPage: 8, cursor: null },
})

// The harness answers each change of a filter like a server that takes its time.
const harness = createInternalPreviewHarness(resolve, { settings: { delayMs: 600 }, empty: internalEmptyView })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example :source="harness.read" :initial-view />
    <template #footer>
      <output aria-live="polite">{{ harness.counts.active > 0 ? '조건에 맞는 도서를 찾는 중입니다' : `요청 ${harness.counts.started}번` }}</output>
    </template>
  </InternalExample>
</template>
