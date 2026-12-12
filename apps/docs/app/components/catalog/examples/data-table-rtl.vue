<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'

const books = [
  { kind: 'leaf', id: 'b1', cells: { title: '새벽의 도서관', author: '김해든', year: 2021 } },
  { kind: 'leaf', id: 'b2', cells: { title: '골목길 지도 읽기', author: '윤다온', year: 2019 } },
  { kind: 'leaf', id: 'b3', cells: { title: '바다를 건너는 새', author: '김해든', year: 2023 } },
] as const

const table = useDataTable({
  source: (request) => ({
    ...request,
    rows: books,
    viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: books.length },
    visibleRowCount: { kind: 'known', value: books.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'title', capabilities: ['sort'] }, { id: 'author', capabilities: ['sort'] }, { id: 'year', capabilities: ['sort'] }], headers: [] },
    removedRowIDs: [],
  }),
})
const DataTable = createDataTableComponents(table)
</script>

<template>
  <!-- In a right to left host the first column sits at the right and the sort buttons follow the direction of the heading text. -->
  <UIHostProvider direction="rtl">
    <div dir="rtl">
      <DataTable.Provider>
        <DataTable.Root aria-label="오른쪽에서 왼쪽으로 표시한 도서 목록">
          <DataTable.Header>
            <DataTable.HeaderRow>
              <DataTable.ColumnHeader column="title">
                도서명
                <DataTable.SortTrigger column="title" aria-label="도서명 정렬" />
              </DataTable.ColumnHeader>
              <DataTable.ColumnHeader column="author">
                저자
                <DataTable.SortTrigger column="author" aria-label="저자 정렬" />
              </DataTable.ColumnHeader>
              <DataTable.ColumnHeader column="year" data-opus-tabular-align="end">
                출판연도
                <DataTable.SortTrigger column="year" aria-label="출판연도 정렬" />
              </DataTable.ColumnHeader>
            </DataTable.HeaderRow>
          </DataTable.Header>
          <DataTable.Body v-slot="{ row }">
            <DataTable.Cell column="title">{{ row.cells.title }}</DataTable.Cell>
            <DataTable.Cell column="author">{{ row.cells.author }}</DataTable.Cell>
            <DataTable.Cell column="year" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.year }}</DataTable.Cell>
          </DataTable.Body>
        </DataTable.Root>
      </DataTable.Provider>
    </div>
  </UIHostProvider>
</template>
