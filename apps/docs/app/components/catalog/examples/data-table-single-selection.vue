<script setup lang="ts">
import { createDataTableComponents, useDataTable, useDataTableContext } from '@sectile/opus'
import { defineComponent, h } from 'vue'

const cards = [
  { kind: 'leaf', id: 'child', cells: { selected: null, name: '어린이 회원', limit: '5권' } },
  { kind: 'leaf', id: 'general', cells: { selected: null, name: '일반 회원', limit: '7권' } },
  { kind: 'leaf', id: 'family', cells: { selected: null, name: '가족 회원', limit: '15권' } },
] as const

const table = useDataTable({
  selectionMode: 'single',
  source: (request) => ({
    ...request,
    rows: cards,
    viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: cards.length },
    visibleRowCount: { kind: 'known', value: cards.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'selected' }, { id: 'name' }, { id: 'limit' }], headers: [] },
    removedRowIDs: [],
  }),
})
const DataTable = createDataTableComponents(table)

const CardSummary = defineComponent({
  setup() {
    const { rowSelection } = useDataTableContext()
    return () => {
      const value = rowSelection.value
      const card = value.kind === 'explicit-rows' ? cards.find(item => item.id === value.rowIDs[0]) : undefined
      return h('p', { 'aria-live': 'polite' }, card ? `${card.cells.name}으로 발급합니다.` : '선택한 회원 유형이 없습니다.')
    }
  },
})
</script>

<template>
  <div>
    <DataTable.Provider>
      <DataTable.Root>
        <DataTable.Caption>회원 유형</DataTable.Caption>
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="selected">선택</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="name">유형</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="limit">대출 한도</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body v-slot="{ row }">
          <DataTable.Cell column="selected">
            <DataTable.SelectionControl name="card" :value="row.id" :aria-label="`${row.cells.name} 선택`" />
          </DataTable.Cell>
          <DataTable.Cell column="name">{{ row.cells.name }}</DataTable.Cell>
          <DataTable.Cell column="limit">{{ row.cells.limit }}</DataTable.Cell>
        </DataTable.Body>
      </DataTable.Root>
      <CardSummary />
    </DataTable.Provider>
  </div>
</template>
