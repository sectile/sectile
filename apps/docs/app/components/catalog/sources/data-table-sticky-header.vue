<script setup lang="ts">
import { createDataTableComponents, useDataTable, type TabularSourceResult } from '@sectile/opus'

type Row = Extract<TabularSourceResult['rows'][number], { readonly kind: 'leaf' }>

const { rows } = defineProps<{ rows: readonly Row[] }>()

const table = useDataTable({
  source: request => ({
    ...request, rows, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: rows.length },
    visibleRowCount: { kind: 'known', value: rows.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'callNumber' }, { id: 'title' }, { id: 'author' }, { id: 'status' }], headers: [] },
    removedRowIDs: [],
  }),
})
const DataTable = createDataTableComponents(table)
</script>

<template>
  <div class="book-scroll" data-opus-tabular-scroll tabindex="0" role="region" aria-label="도서 목록 스크롤">
    <DataTable.Provider>
      <DataTable.Root aria-label="도서 목록">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="callNumber">청구기호</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="author">저자</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="status">대출 상태</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body v-slot="{ row }">
          <DataTable.Cell column="callNumber" data-opus-tabular-numeric>{{ row.cells.callNumber }}</DataTable.Cell>
          <DataTable.Cell column="title">{{ row.cells.title }}</DataTable.Cell>
          <DataTable.Cell column="author">{{ row.cells.author }}</DataTable.Cell>
          <DataTable.Cell column="status">{{ row.cells.status }}</DataTable.Cell>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
  </div>
</template>

<style scoped>
.book-scroll {
  max-block-size: 15rem;
}
</style>
