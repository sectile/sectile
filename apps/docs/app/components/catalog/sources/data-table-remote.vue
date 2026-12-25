<script setup lang="ts">
import { createRemoteTableData, TabularFilterPopover, type DataSource, type RemoteTableAnswer, type RemoteTableRequest } from '@sectile/opus'

// `source.read` answers one page of the books that `request.query` leaves, and how many books match on all pages.
const { source } = defineProps<{ source: DataSource<RemoteTableRequest, RemoteTableAnswer> }>()

const categories = ['총류', '철학', '종교', '사회과학', '자연과학', '기술과학', '예술', '언어', '문학', '역사']
  .map(value => ({ value, label: value }))

// The kind of a column decides how the table sorts, filters and aligns it.
const books = createRemoteTableData({
  columns: [
    { id: 'title', label: '도서명' },
    { id: 'author', label: '저자', sortable: false, filterable: false },
    { id: 'category', label: '분류', sortable: false, filterOptions: categories, filterMultiple: true },
    { id: 'publishedYear', label: '출판연도', type: 'number', filterable: false },
    { id: 'loanCount', label: '누적 대출', type: 'number', filterable: false },
  ],
  source,
})
</script>

<template>
  <UIDataTable :data="books" label="소장 도서" :page-size="8" :filter-popover="TabularFilterPopover" />
</template>
