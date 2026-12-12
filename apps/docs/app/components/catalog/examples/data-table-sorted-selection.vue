<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example, { type SelectionReport } from '../sources/data-table-sorted-selection.vue'

const titles = createInternalLibraryTitles(60)
const { resolve, initialView } = createInternalFlatView(titles, internalLibraryColumns, {
  visible: ['title', 'author', 'publishedYear'],
  access: { kind: 'page', page: 1, itemsPerPage: 6, cursor: null },
})

const report = ref<SelectionReport>({ allMatching: false, count: 0, sorted: false })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:report="report" :source="resolve" :initial-view :total="titles.length" />
    <template #footer>
      <output aria-live="polite">{{ report.allMatching ? `조건에 맞는 도서 ${report.count}권을 모두 선택했고, ${report.sorted ? '정렬한 뒤에도' : '정렬해도'} 그대로입니다` : `${report.count}권을 선택했습니다` }}</output>
    </template>
  </InternalExample>
</template>
