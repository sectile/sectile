<script lang="ts">
// The first and last position, counted from 1, of the rows the page shows.
export type VisibleRange = readonly [first: number, last: number]
</script>

<script setup lang="ts">
import { createDataTableComponents, createTabularSource, useDataTable, type TabularSourceResult } from '@sectile/opus'
import { watch } from 'vue'

type Row = Extract<TabularSourceResult['rows'][number], { readonly kind: 'leaf' }>

const { rows: books, pageSize = 4 } = defineProps<{
  rows: readonly Row[]
  pageSize?: number
}>()

const visibleRange = defineModel<VisibleRange>('visibleRange')

const total = books.length

const pageAccess = (page: number, itemsPerPage: number) => ({
  kind: 'page' as const, page, itemsPerPage, visibleRowCount: null, pagination: null,
})

const source = createTabularSource({
  columns: [{ id: 'callNumber' }, { id: 'title' }],
  source: {
    read(request) {
      const { page, itemsPerPage } = request.access.kind === 'page' ? request.access : pageAccess(1, pageSize)
      const start = (page - 1) * itemsPerPage
      return { rows: books.slice(start, start + itemsPerPage), matchingLeafCount: total, visibleRowCount: total }
    },
  },
})

// The table starts on the third page of the first size.
const table = useDataTable({ source, defaultAccessState: pageAccess(3, pageSize) })

const DataTable = createDataTableComponents(table)

// A new page size asks for the page that holds the row the person was reading, not the same page number.
watch(() => pageSize, (size, previous) => {
  const current = table.pagination.value
  if (!current) return
  const first = (current.page - 1) * previous
  table.dispatch({ type: 'set-access', accessState: pageAccess(Math.floor(first / size) + 1, size) })
})

watch(() => table.pagination.value, current => {
  visibleRange.value = current ? [(current.page - 1) * current.itemsPerPage + 1, Math.min(current.page * current.itemsPerPage, total)] : undefined
}, { immediate: true })
</script>

<template>
  <div data-opus-tabular-scroll tabindex="0" role="region" aria-label="신착 도서 스크롤 영역">
    <DataTable.Provider>
      <DataTable.Root aria-label="신착 도서">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="callNumber">청구기호</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body v-slot="{ row }">
          <DataTable.Cell column="callNumber" data-opus-tabular-numeric>{{ row.cells.callNumber }}</DataTable.Cell>
          <DataTable.Cell column="title">{{ row.cells.title }}</DataTable.Cell>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
  </div>
</template>
