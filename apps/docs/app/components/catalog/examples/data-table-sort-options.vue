<script setup lang="ts">
import { computed, ref } from 'vue'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import { createInternalFlatView, internalEmptyView } from '~/utils/internal-subject-resolver'
import { internalTabularStatusLabels, type InternalTabularStatus } from '~/utils/internal-tabular-status'
import Example, { type SortRule } from '../sources/data-table-sort-options.vue'

// The library's column definitions choose how a header cycles: popular books come first when 누적 대출 is sorted,
// and 출판연도 only switches between the two directions once it is sorted.
const { resolve, initialView } = createInternalFlatView(createInternalLibraryTitles(), internalLibraryColumns, {
  visible: ['title', 'publishedYear', 'dueDate', 'loanCount'],
  access: { kind: 'page', page: 1, itemsPerPage: 8, cursor: null },
  overrides: {
    loanCount: { sortFirstDirection: 'descending' },
    publishedYear: { sortRemovable: false },
  },
})

// The harness is the library's server: it answers each sort after its response time, fails or finds none.
const harness = createInternalPreviewHarness(resolve, { settings: { delayMs: 600 }, empty: internalEmptyView })

const labels = Object.fromEntries(internalLibraryColumns.map(column => [column.id, column.label]))
const sort = ref<readonly SortRule[]>([])
const status = ref<InternalTabularStatus>('not-loaded')
const summary = computed(() => sort.value.length === 0
  ? '정렬 기준 없음, 소장 순서대로 표시'
  : `정렬: ${sort.value.map(rule => `${labels[rule.columnID]} ${rule.direction === 'ascending' ? '오름차순' : '내림차순'}`).join(', ')}`)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:sort="sort" v-model:status="status" :source="harness.read" :initial-view />
    <template #footer>
      <output aria-live="polite">{{ status === 'ready' ? summary : internalTabularStatusLabels[status] }}</output>
    </template>
  </InternalExample>
</template>
