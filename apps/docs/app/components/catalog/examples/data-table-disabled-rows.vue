<script setup lang="ts">
import { createDataTableComponents, useDataTable, useDataTableContext } from '@sectile/opus'
import { defineComponent, h } from 'vue'

const books = [
  { kind: 'leaf', id: 'b1', cells: { selected: null, title: '새벽의 도서관', status: '대출 가능' } },
  { kind: 'leaf', id: 'b2', cells: { selected: null, title: '골목길 지도 읽기', status: '대출 중' } },
  { kind: 'leaf', id: 'b3', cells: { selected: null, title: '바다를 건너는 새', status: '대출 가능' } },
  { kind: 'leaf', id: 'b4', cells: { selected: null, title: '느리게 걷는 계절', status: '정리 중' } },
  { kind: 'leaf', id: 'b5', cells: { selected: null, title: '달빛 아래의 수학', status: '대출 가능' } },
] as const

// 대출 중이거나 정리 중인 도서는 대출 예약 대상으로 고를 수 없습니다. 범위 선택과 전체 선택도 이 행을 건너뜁니다.
const isAvailable = (rowID: string) => books.find(book => book.id === rowID)?.cells.status === '대출 가능'

const table = useDataTable({
  isRowSelectable: isAvailable,
  source: (request) => ({
    ...request,
    rows: books,
    viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: books.length },
    visibleRowCount: { kind: 'known', value: books.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'selected' }, { id: 'title' }, { id: 'status' }], headers: [] },
    removedRowIDs: [],
  }),
})
const DataTable = createDataTableComponents(table)

const BookSummary = defineComponent({
  setup() {
    const { rowSelection } = useDataTableContext()
    return () => {
      const value = rowSelection.value
      return h('p', { 'aria-live': 'polite' }, `${value.kind === 'explicit-rows' ? value.rowIDs.length : 0}권을 대출 대상으로 선택했습니다.`)
    }
  },
})
</script>

<template>
  <div>
    <DataTable.Provider>
      <DataTable.Root>
        <DataTable.Caption>도서</DataTable.Caption>
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="selected">선택</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="status">대출 상태</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body manual v-slot="{ rows }">
          <DataTable.Row v-for="row in rows" :key="row.id" :row-i-d="row.id" :disabled="!isAvailable(row.id)">
            <DataTable.Cell :row-i-d="row.id" column="selected">
              <DataTable.SelectionControl :row-i-d="row.id" name="book" :value="row.id" :aria-label="`${row.cells.title} 선택`" />
            </DataTable.Cell>
            <DataTable.Cell :row-i-d="row.id" column="title">{{ row.cells.title }}</DataTable.Cell>
            <DataTable.Cell :row-i-d="row.id" column="status">{{ row.cells.status }}</DataTable.Cell>
          </DataTable.Row>
        </DataTable.Body>
      </DataTable.Root>
      <BookSummary />
    </DataTable.Provider>
  </div>
</template>
