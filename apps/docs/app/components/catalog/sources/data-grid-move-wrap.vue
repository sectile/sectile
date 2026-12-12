<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'
import { ArrowLeft, ArrowRight } from '@lucide/vue'
import { computed, watchEffect } from 'vue'

const columns = ['web', 'app', 'partner'] as const

const labels = { web: '웹', app: '앱', partner: '제휴' }

const rows = [
  { kind: 'leaf', id: 'morning', cells: { web: 24, app: 18, partner: 6 } },
  { kind: 'leaf', id: 'noon', cells: { web: 39, app: 28, partner: 12 } },
  { kind: 'leaf', id: 'evening', cells: { web: 30, app: 32, partner: 8 } },
] as const

const grid = useDataGrid({
  defaultCursor: { current: { rowID: 'morning', columnID: 'web' } },
  source: request => ({
    ...request, rows, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: rows.length },
    visibleRowCount: { kind: 'known', value: rows.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: columns.map(id => ({ id })), headers: [] },
    removedRowIDs: [],
  }),
})

const cursor = computed(() => {
  const current = grid.snapshot.value.cursor.current
  return current && 'columnID' in current ? current : null
})

const columnLabel = defineModel<string>('columnLabel')

watchEffect(() => {
  const id = cursor.value?.columnID
  columnLabel.value = id === undefined ? undefined : labels[id as keyof typeof labels]
})

const DataGrid = createDataGridComponents(grid)

function move(direction: 'left' | 'right') {
  grid.dispatch({ type: 'move-cell', direction, boundary: 'wrap-axis' })
}
</script>

<template>
  <DataGrid.Provider>
    <DataGrid.Root aria-label="채널별 처리 건수">
      <DataGrid.Header>
        <DataGrid.HeaderRow>
          <DataGrid.ColumnHeader v-for="column in columns" :key="column" :column="column">{{ labels[column] }}</DataGrid.ColumnHeader>
        </DataGrid.HeaderRow>
      </DataGrid.Header>
      <DataGrid.Body v-slot="{ row }">
        <DataGrid.Cell v-for="column in columns" :key="column" :column="column" data-opus-tabular-numeric
          :aria-current="cursor?.rowID === row.id && cursor.columnID === column ? 'true' : undefined">
          {{ row.cells[column] }}건
        </DataGrid.Cell>
      </DataGrid.Body>
    </DataGrid.Root>
  </DataGrid.Provider>
  <div class="column-navigation" role="group" aria-label="열 탐색">
    <UIButton size="sm" variant="outline" :icon="ArrowLeft" label="이전 열" @click="move('left')" />
    <UIButton size="sm" variant="outline" :icon="ArrowRight" label="다음 열" @click="move('right')" />
  </div>
</template>

<style scoped>
.column-navigation {
  display: flex;
  flex-wrap: wrap;
  justify-content: end;
  gap: var(--opus-space-sm);
  margin-block-start: var(--opus-space-sm);
}
</style>
