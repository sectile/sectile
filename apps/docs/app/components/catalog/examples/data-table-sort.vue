<script setup lang="ts">
import { computed, ref } from 'vue'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example, { type SortRule } from '../sources/data-table-sort.vue'

const { resolve, initialView } = createInternalFlatView(createInternalLibraryTitles(), internalLibraryColumns, {
  visible: ['callNumber', 'title', 'author', 'category', 'publishedYear'],
  access: { kind: 'page', page: 1, itemsPerPage: 8, cursor: null },
})

const labels = Object.fromEntries(internalLibraryColumns.map(column => [column.id, column.label]))
const sort = ref<readonly SortRule[]>([])
const summary = computed(() => sort.value.length === 0
  ? '정렬 기준 없음, 소장 순서대로 표시'
  : `정렬: ${sort.value.map(rule => `${labels[rule.columnID]} ${rule.direction === 'ascending' ? '오름차순' : '내림차순'}`).join(', ')}`)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:sort="sort" :source="resolve" :initial-view />
    <template #footer><output aria-live="polite">{{ summary }}</output></template>
  </InternalExample>
</template>
