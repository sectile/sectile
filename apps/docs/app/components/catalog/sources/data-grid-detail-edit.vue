<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

const message = defineModel<string>('message', { default: '수량을 고치면 아래 상세 영역도 같은 값을 보여 줍니다.' })

let orders = [
  { kind: 'leaf' as const, id: 'ORD-3101', cells: { customer: '한빛상사', quantity: 12 } },
  { kind: 'leaf' as const, id: 'ORD-3102', cells: { customer: '새봄식품', quantity: 30 } },
]

const grid = useDataGrid({
  source: request => ({
    ...request, rows: orders, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: orders.length },
    visibleRowCount: { kind: 'known', value: orders.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'customer' }, { id: 'quantity', capabilities: ['edit'], commit: 'optimistic' as const }], headers: [] },
    removedRowIDs: [],
  }),
  defaultDetailExpansion: ['ORD-3101'],
  commitValue: async ({ changes }) => {
    await new Promise(resolve => setTimeout(resolve, 800))
    for (const { cell, value } of changes) {
      orders = orders.map(row => row.id === cell.rowID ? { ...row, cells: { ...row.cells, quantity: Number(value) } } : row)
      message.value = `${value}개로 저장했습니다.`
    }
    grid.reload()
  },
})

const Grid = createDataGridComponents(grid)
</script>

<template>
  <Grid.Provider>
    <Grid.Root aria-label="주문 수량">
      <Grid.Header>
        <Grid.HeaderRow>
          <Grid.ColumnHeader column="customer">고객</Grid.ColumnHeader>
          <Grid.ColumnHeader column="quantity">수량</Grid.ColumnHeader>
        </Grid.HeaderRow>
      </Grid.Header>
      <Grid.Body>
        <template #default="{ row }">
          <Grid.Cell column="customer">
            <Grid.DetailDisclosure :aria-label="`${row.cells.customer} 상세`">
              <ChevronRight aria-hidden="true" />
            </Grid.DetailDisclosure>
            {{ row.cells.customer }}
          </Grid.Cell>
          <Grid.Cell column="quantity" data-opus-tabular-numeric>
            <UITabularNumberEditor column="quantity" integer :min="1" :aria-label="`${row.cells.customer} 수량`" />
            <UITabularEditTrigger
              :aria-label="`${row.cells.customer} 수량 편집, 현재 ${row.cells.quantity}개`"
              @click="grid.dispatch({ type: 'begin-edit', cell: { rowID: row.id, columnID: 'quantity' } })">
              {{ row.cells.quantity }}개
            </UITabularEditTrigger>
          </Grid.Cell>
        </template>
        <template #detail="{ row }">
          <span>{{ row.cells.customer }} 주문 수량 {{ row.cells.quantity }}개</span>
        </template>
      </Grid.Body>
    </Grid.Root>
  </Grid.Provider>
</template>
