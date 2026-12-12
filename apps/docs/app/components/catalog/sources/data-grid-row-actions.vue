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

const Grid = createDataGridComponents(grid)
</script>

<template>
  <Grid.Provider>
    <Grid.Root aria-label="청구서">
      <Grid.Header>
        <Grid.HeaderRow>
          <Grid.ColumnHeader column="customer">고객</Grid.ColumnHeader>
          <Grid.ColumnHeader column="amount" data-opus-tabular-align="end">금액</Grid.ColumnHeader>
          <Grid.ColumnHeader column="actions" data-opus-tabular-align="end">작업</Grid.ColumnHeader>
        </Grid.HeaderRow>
      </Grid.Header>
      <Grid.Body v-slot="{ row }">
        <Grid.Cell column="customer">{{ row.cells.customer }}</Grid.Cell>
        <Grid.Cell column="amount" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ won.format(row.cells.amount) }}원</Grid.Cell>
        <Grid.Cell column="actions" data-opus-tabular-align="end">
          <UIMenuButton :items="actions" @invoke="id => emit('action', row.id, id)">
            <template #trigger>
              <UIButton size="sm" variant="ghost" :icon="Ellipsis" :label="`${row.cells.customer} 청구서 작업`" />
            </template>
          </UIMenuButton>
        </Grid.Cell>
      </Grid.Body>
    </Grid.Root>
  </Grid.Provider>
</template>
