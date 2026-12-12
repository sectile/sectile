<script setup lang="ts">
import { createDataTableComponents, useDataTable, useDataTableContext } from '@sectile/opus'
import { defineComponent, h } from 'vue'

const invoices = [
  { kind: 'leaf', id: 'inv-1', cells: { selected: null, code: 'INV-1041', status: '발행 대기' } },
  { kind: 'leaf', id: 'inv-2', cells: { selected: null, code: 'INV-1042', status: '정산 완료' } },
  { kind: 'leaf', id: 'inv-3', cells: { selected: null, code: 'INV-1043', status: '발행 대기' } },
  { kind: 'leaf', id: 'inv-4', cells: { selected: null, code: 'INV-1044', status: '정산 완료' } },
  { kind: 'leaf', id: 'inv-5', cells: { selected: null, code: 'INV-1045', status: '발행 대기' } },
] as const

// 정산이 끝난 청구서는 선택할 수 없습니다. 범위 선택과 전체 선택도 이 행을 건너뜁니다.
const isPending = (rowID: string) => invoices.find(invoice => invoice.id === rowID)?.cells.status === '발행 대기'

const table = useDataTable({
  isRowSelectable: isPending,
  source: (request) => ({
    ...request,
    rows: invoices,
    viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: invoices.length },
    visibleRowCount: { kind: 'known', value: invoices.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'selected' }, { id: 'code' }, { id: 'status' }], headers: [] },
    removedRowIDs: [],
  }),
})
const DataTable = createDataTableComponents(table)

const InvoiceSummary = defineComponent({
  setup() {
    const { rowSelection } = useDataTableContext()
    return () => {
      const value = rowSelection.value
      return h('p', { 'aria-live': 'polite' }, `${value.kind === 'explicit-rows' ? value.rowIDs.length : 0}건을 발행 대상으로 선택했습니다.`)
    }
  },
})
</script>

<template>
  <div>
    <DataTable.Provider>
      <DataTable.Root>
        <DataTable.Caption>청구서</DataTable.Caption>
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="selected">선택</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="code">번호</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="status">상태</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body manual v-slot="{ rows }">
          <DataTable.Row v-for="row in rows" :key="row.id" :row-i-d="row.id" :disabled="!isPending(row.id)">
            <DataTable.Cell :row-i-d="row.id" column="selected">
              <DataTable.SelectionControl :row-i-d="row.id" name="invoice" :value="row.id" :aria-label="`${row.cells.code} 선택`" />
            </DataTable.Cell>
            <DataTable.Cell :row-i-d="row.id" column="code">{{ row.cells.code }}</DataTable.Cell>
            <DataTable.Cell :row-i-d="row.id" column="status">{{ row.cells.status }}</DataTable.Cell>
          </DataTable.Row>
        </DataTable.Body>
      </DataTable.Root>
      <InvoiceSummary />
    </DataTable.Provider>
  </div>
</template>
