<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { createInternalFlatView, internalEmptyView } from '~/utils/internal-subject-resolver'
import { internalTabularStatusLabels, type InternalTabularStatus } from '~/utils/internal-tabular-status'
import Example from '../sources/data-table-filter-conditions.vue'

// The table opens with two conditions on the title: it starts with 새벽 and contains 편지.
const { resolve, initialView, query } = createInternalFlatView(createInternalLibraryTitles(), internalLibraryColumns, {
  visible: ['title', 'category', 'publishedYear'],
  access: { kind: 'page', page: 1, itemsPerPage: 8, cursor: null },
  // The title header carries two filter buttons, so the column keeps the width they need on a narrow screen.
  overrides: { title: { size: 240 }, category: { size: 130 }, publishedYear: { size: 130 } },
  query: {
    sort: [], groups: [], aggregates: [], pivots: [],
    filters: [
      { id: 'title-starts', scope: 'column', columnID: 'title', predicate: 'starts-with', value: '새벽' },
      { id: 'title-contains', scope: 'column', columnID: 'title', predicate: 'contains', value: '편지' },
    ],
  },
})

// The harness is the library's server: it answers each change of a filter after its response time, fails or finds none.
const harness = createInternalPreviewHarness(resolve, { settings: { delayMs: 600 }, empty: internalEmptyView })

const matching = ref<number>()
const status = ref<InternalTabularStatus>('not-loaded')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:matching="matching" v-model:status="status" :source="harness.read" :initial-view :query />
    <template #footer>
      <output aria-live="polite">
        <template v-if="matching !== undefined && (status === 'ready' || status === 'refetching' || status === 'stale' || status === 'error-refetch')">
          조건에 맞는 도서 {{ matching.toLocaleString('ko-KR') }}권,
        </template>
        {{ internalTabularStatusLabels[status] }}
      </output>
    </template>
  </InternalExample>
</template>
