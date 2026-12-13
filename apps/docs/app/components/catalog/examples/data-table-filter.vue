<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { createInternalFlatView, internalEmptyView } from '~/utils/internal-subject-resolver'
import { internalTabularStatusLabels, type InternalTabularStatus } from '~/utils/internal-tabular-status'
import Example from '../sources/data-table-filter.vue'

const { resolve, initialView } = createInternalFlatView(createInternalLibraryTitles(), internalLibraryColumns, {
  visible: ['callNumber', 'title', 'author', 'category'],
  access: { kind: 'page', page: 1, itemsPerPage: 8, cursor: null },
})

// The harness is the library's server: it answers each filter after its response time, fails or finds none.
const harness = createInternalPreviewHarness(resolve, { settings: { delayMs: 600 }, empty: internalEmptyView })

const matching = ref<number>()
const status = ref<InternalTabularStatus>('not-loaded')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:matching="matching" v-model:status="status" :source="harness.read" :initial-view />
    <template #footer>
      <output aria-live="polite">{{ status === 'ready' && matching !== undefined ? `조건에 맞는 도서 ${matching.toLocaleString('ko-KR')}권` : internalTabularStatusLabels[status] }}</output>
    </template>
  </InternalExample>
</template>
