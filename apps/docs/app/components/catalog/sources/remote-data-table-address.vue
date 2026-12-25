<script lang="ts">
import { createTableQueryParams, type TableColumn, type TabularQueryParamRecord } from '@sectile/opus'

const categories = ['총류', '철학', '종교', '사회과학', '자연과학', '기술과학', '예술', '언어', '문학', '역사']
  .map(value => ({ value, label: value }))

const columns: readonly TableColumn[] = [
  { id: 'title', label: '도서명' },
  { id: 'category', label: '분류', sortable: false, filterOptions: categories, filterMultiple: true },
  { id: 'dueDate', label: '반납 예정일', type: 'date' },
  { id: 'loanCount', label: '누적 대출', type: 'number', filterable: false },
]

// The columns say which parameters exist and which values fit them.
export const params = createTableQueryParams({ columns, names: { dueDate: { min: 'dueFrom', max: 'dueTo' } } })

export interface Book {
  readonly id: string
  readonly title: string
  readonly category: string
  readonly dueDate: string | null
  readonly loanCount: number
}

/** Sends the parameters as they are, for example `$fetch('/api/books', { query: parameters, signal })`. */
export type ReadBooks = (
  parameters: TabularQueryParamRecord,
  options: { readonly signal: AbortSignal },
) => Promise<{ readonly books: readonly Book[], readonly total: number }>
</script>

<script setup lang="ts">
import { TabularFilterPopover, type DataSource, type RemoteTableRequest, type RemoteTableResult, type TabularQueryParamInput } from '@sectile/opus'
import { computed } from 'vue'

const { readBooks } = defineProps<{ readBooks: ReadBooks }>()

// With Vue Router, `route.query` takes the place of `address.value`, and `router.replace({ query })` sets it.
const address = defineModel<TabularQueryParamInput>('address', { default: () => ({}) })

const query = computed({
  get: () => params.fromParams(address.value),
  set: next => { address.value = params.toParams(next) },
})

// The API takes the same parameters as the address, and the page beside them.
const source: DataSource<RemoteTableRequest, RemoteTableResult> = {
  async read(request, { signal }) {
    const { page, itemsPerPage } = request.access
    const { books, total } = await readBooks(params.toParams(request.query, { page: String(page), size: String(itemsPerPage) }), { signal })
    return { rows: books.map(({ id, ...cells }) => ({ id, cells })), total }
  },
}
</script>

<template>
  <UIRemoteDataTable v-model:query="query" :columns :source label="소장 도서" :page-size="6" :filter-popover="TabularFilterPopover" />
</template>
