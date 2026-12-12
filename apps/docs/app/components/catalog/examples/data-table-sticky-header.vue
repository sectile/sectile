<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'

const statuses = ['대출 가능', '대출 중', '예약 있음']
const titles = ['새벽의 도서관', '골목길 지도 읽기', '바다를 건너는 새', '느리게 걷는 계절']
const rows = Array.from({ length: 24 }, (_, index) => ({
  kind: 'leaf' as const, id: String(index + 1),
  cells: { title: `${titles[index % titles.length]} ${index + 1}권`, author: ['김해든', '윤다온', '한서윤'][index % 3]!, status: statuses[index % 3]! },
}))
const table = useDataTable({
  source: request => ({
    ...request, rows, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: rows.length },
    visibleRowCount: { kind: 'known', value: rows.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'title' }, { id: 'author' }, { id: 'status' }], headers: [] },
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
            <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="author">저자</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="status">대출 상태</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body v-slot="{ row }">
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
