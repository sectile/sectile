<script setup lang="ts">
import { createDataGridComponents, createTabularSource, useDataGrid } from '@sectile/opus'

const message = defineModel<string>('message', { default: '' })

let tasks = [
  { kind: 'leaf', id: '1', cells: { task: '시안 검토', status: '완료' } },
  { kind: 'leaf', id: '2', cells: { task: '접근성 검사', status: '대기' } },
] satisfies { kind: 'leaf'; id: string; cells: { task: string; status: string } }[]

const grid = useDataGrid({
  source: createTabularSource({
    columns: [{ id: 'task' }, { id: 'status', capabilities: ['edit'] }],
    source: { read: () => ({ rows: tasks }) },
  }),
  // 저장이 끝날 때까지 셀은 이전 값을 유지하고 저장 중으로 표시됩니다.
  commitValue: async ({ changes }) => {
    message.value = '저장하는 중입니다.'
    await new Promise(resolve => setTimeout(resolve, 700))
    for (const { cell, value } of changes) {
      tasks = tasks.map(row => row.id === cell.rowID ? { ...row, cells: { ...row.cells, status: String(value) } } : row)
    }
    message.value = `${changes.map(({ value }) => value).join(', ')} 상태로 저장했습니다.`
    grid.reload()
  },
})

const DataGrid = createDataGridComponents(grid)

function editStatus(rowID: string) {
  grid.dispatch({ type: 'begin-edit', cell: { rowID, columnID: 'status' } })
}
</script>

<template>
  <DataGrid.Provider>
    <DataGrid.Root aria-label="작업 상태">
      <DataGrid.Header>
        <DataGrid.HeaderRow>
          <DataGrid.ColumnHeader column="task">작업</DataGrid.ColumnHeader>
          <DataGrid.ColumnHeader column="status">상태</DataGrid.ColumnHeader>
        </DataGrid.HeaderRow>
      </DataGrid.Header>
      <DataGrid.Body v-slot="{ row }">
        <DataGrid.Cell column="task">{{ row.cells.task }}</DataGrid.Cell>
        <DataGrid.Cell column="status">
          <UITabularTextEditor column="status" aria-label="새 상태" />
          <UITabularEditTrigger
            :aria-label="`${row.cells.task} 상태 편집, 현재 ${row.cells.status}`"
            @click="editStatus(row.id)">
            {{ row.cells.status }}
          </UITabularEditTrigger>
        </DataGrid.Cell>
      </DataGrid.Body>
    </DataGrid.Root>
  </DataGrid.Provider>
</template>
