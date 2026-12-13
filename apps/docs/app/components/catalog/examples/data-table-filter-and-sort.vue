<script setup lang="ts">
import { computed, ref } from 'vue'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example, { type SortRule } from '../sources/data-table-filter-and-sort.vue'

const { resolve, initialView } = createInternalFlatView(createInternalLibraryTitles(), internalLibraryColumns, {
  visible: ['title', 'category', 'status', 'loanCount'],
  access: { kind: 'page', page: 1, itemsPerPage: 8, cursor: null },
})

const labels = Object.fromEntries(internalLibraryColumns.map(column => [column.id, column.label]))
const rowCount = ref<number>()
const sort = ref<readonly SortRule[]>([])

const summary = computed(() => {
  const order = sort.value.length === 0
    ? '정렬 기준 없음'
    : `${sort.value.map(rule => `${labels[rule.columnID]} ${rule.direction === 'ascending' ? '오름차순' : '내림차순'}`).join(', ')} 정렬`
  return rowCount.value === undefined
    ? '조건에 맞는 도서를 찾는 중입니다'
    : `조건에 맞는 도서 ${rowCount.value.toLocaleString('ko-KR')}권, ${order}`
})
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:row-count="rowCount" v-model:sort="sort" :source="resolve" :initial-view />
    <template #footer>
      <output aria-live="polite">{{ summary }}</output>
    </template>
  </InternalExample>
</template>
