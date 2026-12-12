<script lang="ts">
export interface BookRow {
  readonly id: string
  readonly cells: {
    readonly title: string
    readonly author: string
    readonly category: string
    readonly publishedYear: number
    readonly dueDate: string | null
    readonly loanCount: number
    readonly available: boolean
  }
}
</script>

<script setup lang="ts">
import { createTableData, TabularColumnMenu, TabularExportMenu, TabularFilterPopover, type TabularTransferOutcome } from '@sectile/opus'

const { rows } = defineProps<{ rows: readonly BookRow[] }>()

const selected = defineModel<readonly string[]>('selected', { default: () => [] })
const transfer = defineModel<TabularTransferOutcome>('transfer')

const categories = ['총류', '철학', '종교', '사회과학', '자연과학', '기술과학', '예술', '언어', '문학', '역사']
  .map(value => ({ value, label: value }))

// The column kinds decide how each column sorts, filters, aligns and exports.
const books = createTableData({
  columns: [
    { id: 'title', label: '도서명', pin: 'start' },
    { id: 'author', label: '저자', sortable: false },
    { id: 'category', label: '분류', sortable: false, filterOptions: categories, filterMultiple: true },
    { id: 'publishedYear', label: '출판연도', type: 'number' },
    { id: 'dueDate', label: '반납 예정일', type: 'date' },
    { id: 'loanCount', label: '누적 대출', type: 'number' },
    { id: 'available', label: '대출 가능', type: 'boolean', sortable: false },
  ],
  rows,
})
</script>

<template>
  <div data-opus-tabular-scroll tabindex="0" role="region" aria-label="소장 도서 스크롤 영역">
    <UIDataTable
      v-model:selected="selected"
      :data="books"
      label="소장 도서"
      :page-size="8"
      :filter-popover="TabularFilterPopover"
      :column-menu="TabularColumnMenu"
      :export-menu="TabularExportMenu"
      export-file-name="소장도서"
      transfer-status="hidden"
      selection-mode="multiple"
      lines="columns"
      @transfer="transfer = $event"
    />
  </div>
</template>
