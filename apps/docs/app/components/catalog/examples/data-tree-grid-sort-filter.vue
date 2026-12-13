<script setup lang="ts">
import { computed, ref } from 'vue'
import { internalLodgingColumns } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { createInternalLodgingTree, internalEmptyView, internalRegionQuery } from '~/utils/internal-subject-resolver'
import { internalTabularStatusLabels, type InternalTabularStatus } from '~/utils/internal-tabular-status'
import Example from '../sources/data-tree-grid-sort-filter.vue'

const { resolve, initialView, query } = createInternalLodgingTree({
  query: internalRegionQuery('min'),
  open: 'region',
  visible: ['roomType', 'nightlyRate', 'rating'],
})

// The harness is the stay service: it answers each sort or filter after its response time, fails or finds none.
const harness = createInternalPreviewHarness(resolve, { settings: { delayMs: 600 }, empty: internalEmptyView })

const labels = new Map<string, string>(internalLodgingColumns.map(column => [column.id, column.label]))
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
