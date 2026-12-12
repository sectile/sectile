<script setup lang="ts">
import type { TabularTransferOutcome } from '@sectile/opus'
import { computed, ref } from 'vue'
import { createInternalLibraryTitles } from '~/data/internal-subjects'
import Example, { type BookRow } from '../sources/data-table-local-data.vue'

const rows: readonly BookRow[] = createInternalLibraryTitles(300).map(book => ({
  id: book.id,
  cells: {
    title: book.title, author: book.author, category: book.category, publishedYear: book.publishedYear,
    dueDate: book.dueDate, loanCount: book.loanCount, available: book.status === '대출 가능',
  },
}))

const selected = ref<readonly string[]>([])
const transfer = ref<TabularTransferOutcome>()

const outcome = computed(() => {
  const value = transfer.value
  if (value === undefined) return '내보내기 메뉴와 복사 버튼의 결과가 여기에 나타납니다'
  if (!value.ok) return value.kind === 'export' ? '내보내지 못했습니다' : '복사하지 못했습니다'
  return value.kind === 'export' ? `${value.fileName} 파일로 ${value.rowCount}행을 내보냈습니다` : `${value.rowCount}행 ${value.columnCount}열을 복사했습니다`
})
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:selected="selected" v-model:transfer="transfer" :rows />
    <template #footer>
      <output aria-live="polite">선택한 도서 {{ selected.length }}권. {{ outcome }}</output>
    </template>
  </InternalExample>
</template>
