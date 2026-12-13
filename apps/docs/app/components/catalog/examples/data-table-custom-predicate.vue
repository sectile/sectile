<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLibraryTitles, internalLibrarySnapshotDay } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { internalEmptyView } from '~/utils/internal-subject-resolver'
import { internalTabularStatusLabels, type InternalTabularStatus } from '~/utils/internal-tabular-status'
import Example, { createBookService } from '../sources/data-table-custom-predicate.vue'

const titles = createInternalLibraryTitles()
// Due dates count from the day the catalog snapshot was taken, never from the clock.
const service = createBookService(titles, internalLibrarySnapshotDay)
const initialView = service.initialView({ access: { kind: 'page', page: 1, itemsPerPage: 8, cursor: null } })

// The harness is the library's server: it answers each filter after its response time, fails or finds none.
const harness = createInternalPreviewHarness(service, { settings: { delayMs: 600 }, empty: internalEmptyView })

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
      <output aria-live="polite">
        <template v-if="matching !== undefined && (status === 'ready' || status === 'refetching' || status === 'stale' || status === 'error-refetch')">
          조건에 맞는 도서 {{ matching.toLocaleString('ko-KR') }}권,
        </template>
        {{ internalTabularStatusLabels[status] }}
      </output>
    </template>
  </InternalExample>
</template>
