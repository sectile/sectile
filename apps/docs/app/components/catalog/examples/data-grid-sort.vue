<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

const tasks = [
  { kind: 'leaf', id: '1', cells: { task: '시안 검토', status: '완료' } },
  { kind: 'leaf', id: '2', cells: { task: '접근성 검사', status: '대기' } },
] as const

const grid = useDataGrid({
  source: (request) => {
    const sort = request.query.sort.find((entry) => entry.columnID === 'task')
    const original = tasks
    const rows = sort ? [...original].sort((a, b) => {
      const order = a.cells.task.localeCompare(b.cells.task, 'ko')
      return sort.direction === 'ascending' ? order : -order
    }) : original
    return {
    ...request,
    rows,
    viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: tasks.length },
    visibleRowCount: { kind: 'known', value: tasks.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'task', capabilities: ['sort'] }, { id: 'status' }], headers: [] },
    removedRowIDs: [],
    }
  },
})
const DataGrid = createDataGridComponents(grid)
</script>

<template>
  <DataGrid.Provider>
    <DataGrid.Root aria-label="작업 상태">
      <DataGrid.Header>
        <DataGrid.HeaderRow>
          <DataGrid.ColumnHeader column="task">
            <div class="example-column-heading">
              <span class="example-column-heading__label">작업</span>
              <div class="example-column-heading__actions">
                <DataGrid.SortTrigger column="task" aria-label="작업 정렬" />
              </div>
            </div>
          </DataGrid.ColumnHeader>
          <DataGrid.ColumnHeader column="status">상태</DataGrid.ColumnHeader>
        </DataGrid.HeaderRow>
      </DataGrid.Header>
      <DataGrid.Body v-slot="{ row }">
        <DataGrid.Cell column="task">{{ row.cells.task }}</DataGrid.Cell>
        <DataGrid.Cell column="status">{{ row.cells.status }}</DataGrid.Cell>
      </DataGrid.Body>
    </DataGrid.Root>
  </DataGrid.Provider>
</template>

<style scoped>
.example-column-heading,
.example-column-heading__actions {
  display: flex;
  align-items: center;
  gap: var(--opus-space-xs);
}

.example-column-heading,
.example-column-heading__label {
  min-inline-size: 0;
}

.example-column-heading__actions {
  flex: none;
  block-size: 1lh;
}
</style>
