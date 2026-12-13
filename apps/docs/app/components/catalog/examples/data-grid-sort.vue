<script setup lang="ts">
import { computed, ref } from 'vue'
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { createInternalPreviewHarness, type InternalPreviewTabularRequest } from '~/utils/internal-preview-harness'
import { createInternalFlatView, internalEmptyView } from '~/utils/internal-subject-resolver'
import { internalTabularStatusLabels, type InternalTabularStatus } from '~/utils/internal-tabular-status'
import Example from '../sources/data-grid-sort.vue'

// A playlist is grouped by genre and then ordered by tempo, so only those two columns sort.
const { resolve, initialView, query } = createInternalFlatView(createInternalPlaylistTracks(), internalPlaylistColumns, {
  visible: ['title', 'genre', 'bpm'],
  overrides: { title: { capabilities: [] } },
})

// The harness is the playlist service: it answers each sort after its response time, fails or finds none.
const harness = createInternalPreviewHarness((request: InternalPreviewTabularRequest) => resolve(request), { settings: { delayMs: 600 }, empty: internalEmptyView })

const labels = new Map<string, string>(internalPlaylistColumns.map(column => [column.id, column.label]))
const sort = ref<readonly { columnID: string; direction: 'ascending' | 'descending' }[]>([])
const status = ref<InternalTabularStatus>('not-loaded')

const summary = computed(() => sort.value.length
  ? `정렬: ${sort.value.map(rule => `${labels.get(rule.columnID)} ${rule.direction === 'ascending' ? '오름차순' : '내림차순'}`).join(', ')}`
  : '정렬 없음, 원래 순서')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:sort="sort" v-model:status="status" :resolve="harness.read" :initial-view :query />
    <template #footer>
      <output aria-live="polite">{{ status === 'ready' ? summary : internalTabularStatusLabels[status] }}</output>
    </template>
  </InternalExample>
</template>
