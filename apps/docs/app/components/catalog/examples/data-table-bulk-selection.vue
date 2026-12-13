<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example, { type SelectionReport } from '../sources/data-table-bulk-selection.vue'

const titles = createInternalLibraryTitles(120)
const { resolve, initialView } = createInternalFlatView(titles, internalLibraryColumns, {
  visible: ['title', 'author', 'branch'],
  access: { kind: 'page', page: 1, itemsPerPage: 8, cursor: null },
})

const report = ref<SelectionReport>({ allMatching: false, count: 0, matching: null })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:report="report" :source="resolve" :initial-view />
    <template #footer>
      <output aria-live="polite">{{ report.matching === null ? '도서를 찾는 중입니다' : report.allMatching ? `검색한 도서 ${report.matching.toLocaleString('ko-KR')}권 가운데 ${report.count.toLocaleString('ko-KR')}권을 선택했습니다` : `검색한 도서 ${report.matching.toLocaleString('ko-KR')}권 가운데 ${report.count.toLocaleString('ko-KR')}권을 직접 골랐습니다` }}</output>
    </template>
  </InternalExample>
</template>
