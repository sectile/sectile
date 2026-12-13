<script setup lang="ts">
import { computed, ref } from 'vue'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { createInternalFlatView, internalEmptyView } from '~/utils/internal-subject-resolver'
import { internalTabularStatusLabels, type InternalTabularStatus } from '~/utils/internal-tabular-status'
import Example, { type SortRule } from '../sources/data-table-filter-and-sort.vue'

const { resolve, initialView } = createInternalFlatView(createInternalLibraryTitles(), internalLibraryColumns, {
  visible: ['title', 'category', 'status', 'loanCount'],
  access: { kind: 'page', page: 1, itemsPerPage: 8, cursor: null },
})

// The harness is the library's server: it answers each filter or sort after its response time, fails or finds none.
const harness = createInternalPreviewHarness(resolve, { settings: { delayMs: 600 }, empty: internalEmptyView })

const labels = Object.fromEntries(internalLibraryColumns.map(column => [column.id, column.label]))
const rowCount = ref<number>()
const sort = ref<readonly SortRule[]>([])
const status = ref<InternalTabularStatus>('not-loaded')

const summary = computed(() => {
  const order = sort.value.length === 0
    ? '정렬 기준 없음'
    : `${sort.value.map(rule => `${labels[rule.columnID]} ${rule.direction === 'ascending' ? '오름차순' : '내림차순'}`).join(', ')} 정렬`
  return status.value !== 'ready' || rowCount.value === undefined
    ? internalTabularStatusLabels[status.value]
    : `조건에 맞는 도서 ${rowCount.value.toLocaleString('ko-KR')}권, ${order}`
})
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:row-count="rowCount" v-model:sort="sort" v-model:status="status" :source="harness.read" :initial-view />
    <template #footer>
      <output aria-live="polite">{{ summary }}</output>
    </template>
  </InternalExample>
</template>
