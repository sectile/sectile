<script setup lang="ts">
import { createInternalLibraryTitles, internalLibraryColumns } from '~/data/internal-subjects'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example from './sources/data-table.vue'

const titles = createInternalLibraryTitles()
const { resolve, initialView } = createInternalFlatView(titles, internalLibraryColumns, {
  visible: ['callNumber', 'title', 'author', 'category', 'status', 'loanCount'],
  access: { kind: 'page', page: 1, itemsPerPage: 10, cursor: null },
})
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example :source="resolve" :initial-view />
    <template #footer>
      <output>소장 도서 {{ titles.length.toLocaleString('ko-KR') }}권 중 10권을 한 페이지에 보여 줍니다</output>
    </template>
  </InternalExample>
</template>
