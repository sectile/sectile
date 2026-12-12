<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

const message = defineModel<string>('message', { default: '재고를 고쳐 보세요. 100을 넘는 값은 서버가 거절합니다.' })

let rows = [
  { kind: 'leaf' as const, id: 'cable', cells: { name: '충전 케이블', stock: 18 } },
  { kind: 'leaf' as const, id: 'adapter', cells: { name: '전원 어댑터', stock: 24 } },
]

const grid = useDataGrid({
  source: request => ({
    ...request, rows, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: rows.length },
    visibleRowCount: { kind: 'known', value: rows.length },
    // optimistic 열은 저장하는 동안에도 새 값을 먼저 보여 줍니다.
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'name' }, { id: 'stock', capabilities: ['edit'], commit: 'optimistic' as const }], headers: [] },
    removedRowIDs: [],
  }),
  commitValue: async ({ changes }) => {
    message.value = '저장하는 중입니다.'
    await new Promise(resolve => setTimeout(resolve, 900))
    for (const { cell, value } of changes) {
      if (Number(value) > 100) {
        message.value = '서버가 거절해 이전 값으로 돌아갔습니다.'
        throw new Error('재고는 100개를 넘을 수 없습니다.')
      }
      rows = rows.map(row => row.id === cell.rowID ? { ...row, cells: { ...row.cells, stock: Number(value) } } : row)
      message.value = `${value}개로 저장했습니다.`
    }
    grid.reload()
  },
  onCommitError: () => {},
})

const Grid = createDataGridComponents(grid)

function editStock(rowID: string) {
  grid.dispatch({ type: 'begin-edit', cell: { rowID, columnID: 'stock' } })
}
</script>

<template>
  <Grid.Provider>
    <Grid.Root aria-label="재고">
      <Grid.Header>
        <Grid.HeaderRow>
          <Grid.ColumnHeader column="name">품목</Grid.ColumnHeader>
          <Grid.ColumnHeader column="stock">재고</Grid.ColumnHeader>
        </Grid.HeaderRow>
      </Grid.Header>
      <Grid.Body v-slot="{ row }">
        <Grid.Cell column="name">{{ row.cells.name }}</Grid.Cell>
        <Grid.Cell v-slot="{ cellState }" column="stock" data-opus-tabular-numeric>
          <UITabularNumberEditor column="stock" integer :min="0" :aria-label="`${row.cells.name} 재고`" />
          <UITabularEditTrigger
            :aria-label="`${row.cells.name} 재고 편집, 현재 ${row.cells.stock}개`"
            @click="editStock(row.id)">
            {{ row.cells.stock }}개{{ cellState === 'saving' ? ' (저장 중)' : '' }}
          </UITabularEditTrigger>
        </Grid.Cell>
      </Grid.Body>
    </Grid.Root>
  </Grid.Provider>
</template>
