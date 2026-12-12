<script setup lang="ts">
import { createDataTableComponents, createTabularPredicates, useDataTable } from '@sectile/opus'

const books = [
  { kind: 'leaf', id: '1', cells: { title: '새벽의 도서관', author: '김해든' } },
  { kind: 'leaf', id: '2', cells: { title: '골목길 지도 읽기', author: '윤다온' } },
] as const

// The built-in text predicates also match Korean initials, so 'ㅅㅂ' finds 새벽의 도서관.
const predicates = createTabularPredicates()

const table = useDataTable({
  source: (request) => {
    const rows = books.filter((row) => request.query.filters.every(filter => predicates.contains(row, filter, (record, columnID) => record.cells[columnID as 'title' | 'author'])))
    return {
      ...request,
      rows,
      viewRevision: request.requestID,
      matchingLeafCount: { kind: 'known', value: rows.length },
      visibleRowCount: { kind: 'known', value: rows.length },
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'title', capabilities: ['filter'] }, { id: 'author' }], headers: [] },
      removedRowIDs: [],
    }
  },
})
const DataTable = createDataTableComponents(table)
</script>

<template>
  <DataTable.Provider>
    <DataTable.Root>
      <DataTable.Caption>도서</DataTable.Caption>
      <DataTable.Header>
        <DataTable.HeaderRow>
          <DataTable.ColumnHeader column="title">
            <div class="example-column-heading">
              <span class="example-column-heading__label">도서명</span>
              <div class="example-column-heading__actions">
                <UITabularFilterPopover
                  label="도서명 필터"
                  :controller="table"
                  column="title"
                  predicate="contains"
                  id="title-search"
                >
                  <DataTable.FilterControl
                    scope="column"
                    column="title"
                    id="title-search"
                    predicate="contains"
                    aria-label="도서명 검색"
                    placeholder="도서명 입력"
                    class="opus-field-control"
                    data-opus-control-size="sm"
                  />
                </UITabularFilterPopover>
              </div>
            </div>
          </DataTable.ColumnHeader>
          <DataTable.ColumnHeader column="author">저자</DataTable.ColumnHeader>
        </DataTable.HeaderRow>
      </DataTable.Header>
      <DataTable.Body>
        <template #default="{ row }">
          <DataTable.Cell column="title">{{ row.cells.title }}</DataTable.Cell>
          <DataTable.Cell column="author">{{ row.cells.author }}</DataTable.Cell>
        </template>
        <template #empty>
          <tr><td class="opus-tabular-empty" colspan="2">일치하는 도서가 없습니다.</td></tr>
        </template>
      </DataTable.Body>
    </DataTable.Root>
  </DataTable.Provider>
</template>

<style scoped>
.example-column-heading,
.example-column-heading__actions {
  display: flex;
  align-items: center;
  gap: var(--opus-space-xs);
}

.example-column-heading,
.example-column-heading__label {
  min-inline-size: 0;
}

.example-column-heading__actions {
  flex: none;
  block-size: 1lh;
}
</style>
