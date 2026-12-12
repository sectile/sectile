<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'

const books = [
  { kind: 'leaf', id: '1', cells: { title: '새벽의 도서관', author: '김해든', year: 2021 } },
  { kind: 'leaf', id: '2', cells: { title: '골목길 지도 읽기', author: '윤다온', year: 2019 } },
  { kind: 'leaf', id: '3', cells: { title: '바다를 건너는 새', author: '김해든', year: 2023 } },
  { kind: 'leaf', id: '4', cells: { title: '느리게 걷는 계절', author: '한서윤', year: 2019 } },
  { kind: 'leaf', id: '5', cells: { title: '달빛 아래의 수학', author: '윤다온', year: 2022 } },
] as const

type Column = 'title' | 'author' | 'year'

function compare(a: (typeof books)[number], b: (typeof books)[number], column: Column) {
  const left = a.cells[column]
  const right = b.cells[column]
  return typeof left === 'number' && typeof right === 'number' ? left - right : String(left).localeCompare(String(right), 'ko')
}

// The sort rules arrive in priority order: a tie on the first column falls through to the next.
const table = useDataTable({
  source: (request) => {
    const rules = request.query.sort
    const rows = rules.length > 0 ? [...books].sort((a, b) => {
      for (const rule of rules) {
        const order = compare(a, b, rule.columnID as Column)
        if (order !== 0) return rule.direction === 'ascending' ? order : -order
      }
      return 0
    }) : books
    return {
    ...request,
    rows,
    viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: books.length },
    visibleRowCount: { kind: 'known', value: books.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'title', capabilities: ['sort'] }, { id: 'author', capabilities: ['sort'] }, { id: 'year', capabilities: ['sort'] }], headers: [] },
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
                <DataTable.SortTrigger column="title" aria-label="도서명 정렬" />
              </div>
            </div>
          </DataTable.ColumnHeader>
          <DataTable.ColumnHeader column="author">
            <div class="example-column-heading">
              <span class="example-column-heading__label">저자</span>
              <div class="example-column-heading__actions">
                <DataTable.SortTrigger column="author" aria-label="저자 정렬" />
              </div>
            </div>
          </DataTable.ColumnHeader>
          <DataTable.ColumnHeader column="year" data-opus-tabular-align="end">
            <div class="example-column-heading">
              <span class="example-column-heading__label">출판연도</span>
              <div class="example-column-heading__actions">
                <DataTable.SortTrigger column="year" aria-label="출판연도 정렬" />
              </div>
            </div>
          </DataTable.ColumnHeader>
        </DataTable.HeaderRow>
      </DataTable.Header>
      <DataTable.Body manual v-slot="{ rows }">
        <UITabularRows>
          <DataTable.Row v-for="row in rows" :key="row.id" :row-i-d="row.id">
            <DataTable.Cell :row-i-d="row.id" column="title">{{ row.cells.title }}</DataTable.Cell>
            <DataTable.Cell :row-i-d="row.id" column="author">{{ row.cells.author }}</DataTable.Cell>
            <DataTable.Cell :row-i-d="row.id" column="year" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.year }}</DataTable.Cell>
          </DataTable.Row>
        </UITabularRows>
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
