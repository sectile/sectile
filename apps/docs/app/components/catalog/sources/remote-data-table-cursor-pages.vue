<script lang="ts">
export interface Book {
  readonly id: string
  readonly callNumber: string
  readonly title: string
  readonly branch: string
}

/** The API of the library: it neither counts nor sorts, and names the next page by a cursor. */
export type ReadBooks = (
  request: { readonly after: string | null, readonly limit: number },
  options: { readonly signal: AbortSignal },
) => Promise<{ readonly books: readonly Book[], readonly next: string | null }>
</script>

<script setup lang="ts">
import type { DataSource, RemoteTableRequest, RemoteTableResult, TableColumn } from '@sectile/opus'

const { readBooks } = defineProps<{ readBooks: ReadBooks }>()

const columns: readonly TableColumn[] = [
  { id: 'callNumber', label: '청구기호', sortable: false },
  { id: 'title', label: '도서명', sortable: false },
  { id: 'branch', label: '소장 도서관', sortable: false },
]

// The table keeps the cursors it was given, so the API only has to answer the page that follows one.
const source: DataSource<RemoteTableRequest, RemoteTableResult> = {
  async read({ access }, { signal }) {
    const { books, next } = await readBooks({ after: access.cursor, limit: access.itemsPerPage }, { signal })
    return { rows: books.map(({ id, ...cells }) => ({ id, cells })), nextCursor: next }
  },
}
</script>

<template>
  <UIRemoteDataTable :columns :source label="새로 들어온 도서" :page-size="6" />
</template>
