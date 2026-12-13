<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { createInternalFlatView, internalEmptyView } from '~/utils/internal-subject-resolver'
import { internalTabularStatusLabels, type InternalTabularStatus } from '~/utils/internal-tabular-status'
import Example from '../sources/data-table-state-slots.vue'

const { resolve } = createInternalFlatView(createInternalLibraryTitles(), internalLibraryColumns, {
  visible: ['title', 'author', 'status'],
  access: { kind: 'page', page: 1, itemsPerPage: 8, cursor: null },
})

// The harness is the library's server. The first request fails once, so the table starts on the failure notice and its retry.
const harness = createInternalPreviewHarness(resolve, { settings: { delayMs: 600 }, empty: internalEmptyView })
harness.failNext()

const status = ref<InternalTabularStatus>('not-loaded')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:status="status" :source="harness.read" />
    <template #footer>
      <output aria-live="polite">{{ internalTabularStatusLabels[status] }}</output>
    </template>
  </InternalExample>
</template>
