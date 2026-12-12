<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

const tasks = [
  { kind: 'leaf', id: '1', cells: { task: '시안 검토', owner: '민지', status: '완료' } },
  { kind: 'leaf', id: '2', cells: { task: '접근성 검사', owner: '서준', status: '대기' } },
] as const

const labels = { task: '작업', owner: '담당자', status: '상태' } as const

const grid = useDataGrid({
  source: request => ({
    ...request,
    rows: tasks,
    viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: tasks.length },
    visibleRowCount: { kind: 'known', value: tasks.length },
    columnSchema: {
      revision: request.columnSchemaRevision,
      columns: [
        { id: 'task', grow: 1, minSize: 160 },
        { id: 'owner', size: 120, minSize: 80, maxSize: 240 },
        { id: 'status', size: 96, initialPin: 'end' as const },
      ],
      headers: [],
    },
    removedRowIDs: [],
  }),
})
const DataGrid = createDataGridComponents(grid)
</script>

<template>
  <DataGrid.Provider>
    <DataGrid.Root aria-label="작업 열 구성" v-slot="{ columns }">
      <DataGrid.Header>
        <DataGrid.HeaderRow>
          <DataGrid.ColumnHeader v-for="id in columns" :key="id" :column="id" reorderable>
            {{ labels[id] }}
            <DataGrid.ColumnResizeHandle v-if="id !== 'task'" :column="id" :aria-label="`${labels[id]} 열 너비 조절`" />
          </DataGrid.ColumnHeader>
        </DataGrid.HeaderRow>
      </DataGrid.Header>
      <DataGrid.Body v-slot="{ row }">
        <DataGrid.Cell v-for="id in columns" :key="id" :column="id">{{ row.cells[id] }}</DataGrid.Cell>
      </DataGrid.Body>
    </DataGrid.Root>
  </DataGrid.Provider>
</template>
