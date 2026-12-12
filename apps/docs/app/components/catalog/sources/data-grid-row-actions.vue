<script setup lang="ts">
import { Ellipsis } from '@lucide/vue'
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

const invoices = [
  { kind: 'leaf', id: 'INV-204', cells: { customer: '한빛상사', amount: 420000, actions: null } },
  { kind: 'leaf', id: 'INV-205', cells: { customer: '새봄식품', amount: 185000, actions: null } },
  { kind: 'leaf', id: 'INV-206', cells: { customer: '대성기획', amount: 96000, actions: null } },
] as const

const actions = [
  { id: 'send', parentID: null, label: '메일로 보내기' },
  { id: 'duplicate', parentID: null, label: '복제' },
  { id: 'void', parentID: null, label: '취소 처리', tone: 'danger' as const, separatorBefore: true },
]

// The application receives the row ID and the action; the table holds no state for the menu.
const emit = defineEmits<{ action: [rowID: string, actionID: string] }>()

const won = new Intl.NumberFormat('ko-KR')

const grid = useDataGrid({
  source: request => ({
    ...request, rows: invoices, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: invoices.length },
    visibleRowCount: { kind: 'known', value: invoices.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'customer' }, { id: 'amount' }, { id: 'actions' }], headers: [] },
    removedRowIDs: [],
  }),
})

const DataGrid = createDataGridComponents(grid)
</script>

<template>
  <DataGrid.Provider>
    <DataGrid.Root aria-label="청구서">
      <DataGrid.Header>
        <DataGrid.HeaderRow>
          <DataGrid.ColumnHeader column="customer">고객</DataGrid.ColumnHeader>
          <DataGrid.ColumnHeader column="amount" data-opus-tabular-align="end">금액</DataGrid.ColumnHeader>
          <DataGrid.ColumnHeader column="actions" data-opus-tabular-align="end">작업</DataGrid.ColumnHeader>
        </DataGrid.HeaderRow>
      </DataGrid.Header>
      <DataGrid.Body v-slot="{ row }">
        <DataGrid.Cell column="customer">{{ row.cells.customer }}</DataGrid.Cell>
        <DataGrid.Cell column="amount" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ won.format(row.cells.amount) }}원</DataGrid.Cell>
        <DataGrid.Cell column="actions" data-opus-tabular-align="end">
          <UIMenuButton :items="actions" @invoke="id => emit('action', row.id, id)">
            <template #trigger>
              <UIButton size="sm" variant="ghost" :icon="Ellipsis" :label="`${row.cells.customer} 청구서 작업`" />
            </template>
          </UIMenuButton>
        </DataGrid.Cell>
      </DataGrid.Body>
    </DataGrid.Root>
  </DataGrid.Provider>
</template>
