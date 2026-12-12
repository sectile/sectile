<script setup lang="ts">
import { createDataTableComponents, useDataTable, useDataTableContext } from '@sectile/opus'
import { defineComponent, h } from 'vue'

const books = [
  { kind: 'leaf', id: 'b1', cells: { selection: null, title: '새벽의 도서관', author: '김해든' } },
  { kind: 'leaf', id: 'b2', cells: { selection: null, title: '골목길 지도 읽기', author: '윤다온' } },
] as const
const data = useDataTable({
  source: (request) => ({
    ...request,
    rows: books,
    viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: books.length },
    visibleRowCount: { kind: 'known', value: books.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'selection' }, { id: 'title' }, { id: 'author' }], headers: [] },
    removedRowIDs: [],
  }),
})
const DataTable = createDataTableComponents(data)

const SelectionSummary = defineComponent({
  setup() {
    const { rowSelection } = useDataTableContext()
    return () => {
      const value = rowSelection.value
      const text = value.kind === 'all-matching' ? '이 범위의 모든 도서를 선택했습니다.' : `${value.rowIDs.length}권을 선택했습니다.`
      return h('p', { 'aria-live': 'polite' }, text)
    }
  },
})
</script>

<template>
  <div>
    <DataTable.Provider>
      <DataTable.Root>
        <DataTable.Caption>신착 도서</DataTable.Caption>
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="selection">
              <DataTable.BulkSelectionControl :target="{ kind: 'all-matching' }" aria-label="현재 범위의 도서 모두 선택" />
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="author">저자</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body v-slot="{ row }">
          <DataTable.Cell column="selection">
            <DataTable.SelectionControl name="row" :value="row.id" :aria-label="`${row.cells.title} 선택`" />
          </DataTable.Cell>
          <DataTable.Cell column="title">{{ row.cells.title }}</DataTable.Cell>
          <DataTable.Cell column="author">{{ row.cells.author }}</DataTable.Cell>
        </DataTable.Body>
      </DataTable.Root>
      <SelectionSummary />
    </DataTable.Provider>
  </div>
</template>
