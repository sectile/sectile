<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'

const selectedCount = defineModel<number>('selectedCount', { default: 0 })

const books = [
  { kind: 'leaf', id: 'b1', cells: { selected: null, title: '새벽의 도서관', author: '김해든' } },
  { kind: 'leaf', id: 'b2', cells: { selected: null, title: '골목길 지도 읽기', author: '윤다온' } },
  { kind: 'leaf', id: 'b3', cells: { selected: null, title: '바다를 건너는 새', author: '한서윤' } },
] as const

const table = useDataTable({
  onRowSelectionChange(selection) {
    selectedCount.value = selection.kind === 'all-matching'
      ? books.length - selection.excludedRowIDs.length
      : selection.rowIDs.length
  },
  source: (request) => ({
    ...request,
    rows: books,
    viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: books.length },
    visibleRowCount: { kind: 'known', value: books.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'selected' }, { id: 'title' }, { id: 'author' }], headers: [] },
    removedRowIDs: [],
  }),
})

const DataTable = createDataTableComponents(table)
</script>

<template>
  <DataTable.Provider>
    <DataTable.Root>
      <DataTable.Caption>신착 도서</DataTable.Caption>
      <DataTable.Header>
        <DataTable.HeaderRow>
          <DataTable.ColumnHeader column="selected">선택</DataTable.ColumnHeader>
          <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
          <DataTable.ColumnHeader column="author">저자</DataTable.ColumnHeader>
        </DataTable.HeaderRow>
      </DataTable.Header>
      <DataTable.Body v-slot="{ row }">
        <DataTable.Cell column="selected">
          <DataTable.SelectionControl name="row" :value="row.id" :aria-label="`${row.cells.title} 선택`" />
        </DataTable.Cell>
        <DataTable.Cell column="title">{{ row.cells.title }}</DataTable.Cell>
        <DataTable.Cell column="author">{{ row.cells.author }}</DataTable.Cell>
      </DataTable.Body>
    </DataTable.Root>
  </DataTable.Provider>
</template>
