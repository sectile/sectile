<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

const message = defineModel<string>('message', { default: '셀의 편집 버튼을 눌러 값을 바꿔 보세요.' })

const statuses = [
  { value: 'todo', label: '대기' },
  { value: 'doing', label: '진행 중' },
  { value: 'done', label: '완료' },
]

let rows = [
  { kind: 'leaf' as const, id: 'a', cells: { task: '시안 검토', status: 'doing', due: '2026-03-12', reviewed: false } },
  { kind: 'leaf' as const, id: 'b', cells: { task: '접근성 검사', status: 'todo', due: '2026-03-20', reviewed: true } },
]

const grid = useDataGrid({
  source: request => ({
    ...request, rows, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: rows.length },
    visibleRowCount: { kind: 'known', value: rows.length },
    columnSchema: {
      revision: request.columnSchemaRevision,
      columns: [{ id: 'task' }, { id: 'status', capabilities: ['edit'] }, { id: 'due', capabilities: ['edit'] }, { id: 'reviewed', capabilities: ['edit'] }],
      headers: [],
    },
    removedRowIDs: [],
  }),
  commitValue: async ({ changes }) => {
    await new Promise(resolve => setTimeout(resolve, 300))
    for (const { cell, value } of changes) {
      rows = rows.map(row => row.id === cell.rowID ? { ...row, cells: { ...row.cells, [cell.columnID]: value } } : row)
      message.value = `${cell.columnID} 값을 ${String(value)}(으)로 저장했습니다.`
    }
    grid.reload()
  },
})

const Grid = createDataGridComponents(grid)

const labelOf = (value: string) => statuses.find(status => status.value === value)?.label ?? value

function edit(rowID: string, columnID: string) {
  grid.dispatch({ type: 'begin-edit', cell: { rowID, columnID } })
}
</script>

<template>
  <Grid.Provider>
    <Grid.Root aria-label="작업 일정">
      <Grid.Header>
        <Grid.HeaderRow>
          <Grid.ColumnHeader column="task">작업</Grid.ColumnHeader>
          <Grid.ColumnHeader column="status">상태</Grid.ColumnHeader>
          <Grid.ColumnHeader column="due">마감일</Grid.ColumnHeader>
          <Grid.ColumnHeader column="reviewed">검토</Grid.ColumnHeader>
        </Grid.HeaderRow>
      </Grid.Header>
      <Grid.Body v-slot="{ row }">
        <Grid.Cell column="task">{{ row.cells.task }}</Grid.Cell>
        <Grid.Cell column="status">
          <!-- 선택하는 즉시 확정합니다. -->
          <UITabularSelectEditor column="status" :options="statuses" :aria-label="`${row.cells.task} 상태`" />
          <UITabularEditTrigger :aria-label="`${row.cells.task} 상태 편집`" @click="edit(row.id, 'status')">
            {{ labelOf(row.cells.status) }}
          </UITabularEditTrigger>
        </Grid.Cell>
        <Grid.Cell column="due">
          <UITabularDateEditor column="due" :aria-label="`${row.cells.task} 마감일`" />
          <UITabularEditTrigger :aria-label="`${row.cells.task} 마감일 편집`" @click="edit(row.id, 'due')">
            {{ row.cells.due }}
          </UITabularEditTrigger>
        </Grid.Cell>
        <Grid.Cell column="reviewed">
          <UITabularCheckboxEditor column="reviewed" :aria-label="`${row.cells.task} 검토 완료`" />
          <UITabularEditTrigger :aria-label="`${row.cells.task} 검토 편집`" @click="edit(row.id, 'reviewed')">
            {{ row.cells.reviewed ? '검토함' : '검토 전' }}
          </UITabularEditTrigger>
        </Grid.Cell>
      </Grid.Body>
    </Grid.Root>
  </Grid.Provider>
</template>
