<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

const message = defineModel<string>('message', { default: '수량 옆 편집 버튼을 누르세요.' })

let rows = [
  { kind: 'leaf' as const, id: 'cable', cells: { name: '충전 케이블', quantity: 18 } },
  { kind: 'leaf' as const, id: 'adapter', cells: { name: '전원 어댑터', quantity: 24 } },
  { kind: 'leaf' as const, id: 'holder', cells: { name: '기기 거치대', quantity: 8 } },
]

const grid = useDataGrid({
  source: request => ({
    ...request, rows, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: rows.length },
    visibleRowCount: { kind: 'known', value: rows.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'name' }, { id: 'quantity', capabilities: ['edit'] }], headers: [] },
    removedRowIDs: [],
  }),
  commitValue: ({ changes }) => {
    for (const { cell, value } of changes) {
      rows = rows.map(row => row.id === cell.rowID ? { ...row, cells: { ...row.cells, quantity: Number(value) } } : row)
      message.value = `${value}개로 저장했습니다.`
    }
    grid.reload()
  },
})

const Grid = createDataGridComponents(grid)

function editQuantity(rowID: string) {
  grid.dispatch({ type: 'begin-edit', cell: { rowID, columnID: 'quantity' } })
}
</script>

<template>
  <Grid.Provider>
    <Grid.Root aria-label="재고 수량">
      <Grid.Header>
        <Grid.HeaderRow>
          <Grid.ColumnHeader column="name">품목</Grid.ColumnHeader>
          <Grid.ColumnHeader column="quantity">재고 수량</Grid.ColumnHeader>
        </Grid.HeaderRow>
      </Grid.Header>
      <Grid.Body v-slot="{ row }">
        <Grid.Cell column="name">{{ row.cells.name }}</Grid.Cell>
        <Grid.Cell column="quantity" data-opus-tabular-numeric>
          <!-- 정수가 아니거나 범위를 벗어난 값은 확정되지 않고, 입력 아래에 이유가 표시됩니다. -->
          <UITabularNumberEditor column="quantity" integer :min="0" :max="999" :step="1" blur="keep" :aria-label="`${row.cells.name} 수량`" />
          <UITabularEditTrigger
            :aria-label="`${row.cells.name} 수량 편집, 현재 ${row.cells.quantity}개`"
            @click="editQuantity(row.id)">
            {{ row.cells.quantity }}개
          </UITabularEditTrigger>
        </Grid.Cell>
      </Grid.Body>
    </Grid.Root>
  </Grid.Provider>
</template>
