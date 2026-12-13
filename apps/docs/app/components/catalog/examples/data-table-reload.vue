<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { createInternalFlatView, internalEmptyView } from '~/utils/internal-subject-resolver'
import { internalTabularStatusLabels, type InternalTabularStatus } from '~/utils/internal-tabular-status'
import Example from '../sources/data-table-reload.vue'

const { resolve } = createInternalFlatView(createInternalLibraryTitles(), internalLibraryColumns, { visible: ['title', 'author', 'status'] })

// The harness is the library's server: it can be slow, fail or find no title.
const harness = createInternalPreviewHarness(resolve, { settings: { delayMs: 600 }, empty: internalEmptyView })
const status = ref<InternalTabularStatus>('not-loaded')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:status="status" :source="harness.read" />
    <template #footer>
      <output aria-live="polite">신착 도서: {{ internalTabularStatusLabels[status] }}</output>
    </template>
  </InternalExample>
</template>
