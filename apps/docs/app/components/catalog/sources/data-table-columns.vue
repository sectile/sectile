<script lang="ts">
export const columns = [
  { id: 'filename', label: '문서' },
  { id: 'owner', label: '담당자' },
  { id: 'version', label: '버전' },
] as const
</script>

<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'
import { computed, watch } from 'vue'

const rows = [
  { kind: 'leaf', id: '1', cells: { filename: '접근성 안내', owner: '민지', version: '1.8' } },
  { kind: 'leaf', id: '2', cells: { filename: '서비스 정책', owner: '서준', version: '3.1' } },
  { kind: 'leaf', id: '3', cells: { filename: '예약 관리', owner: '지우', version: '2.4' } },
] as const

const table = useDataTable({
  source: request => ({
    ...request, rows, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: rows.length },
    visibleRowCount: { kind: 'known', value: rows.length },
    columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] },
    removedRowIDs: [],
  }),
})

const columnState = computed(() => table.snapshot.value.state.columnState)

const visible = computed(() => columns.filter(column => !columnState.value.hidden.includes(column.id)))

const visibleCount = defineModel<number>('visibleCount', { default: columns.length })

watch(() => visible.value.length, count => { visibleCount.value = count })

const DataTable = createDataTableComponents(table)

function toggleColumn(id: string) {
  const state = columnState.value
  const hidden = state.hidden.includes(id) ? state.hidden.filter(value => value !== id) : [...state.hidden, id]
  table.dispatch({ type: 'set-column-state', columnState: { ...state, hidden } })
}
</script>

<template>
  <div class="example-surface__bar">
    <UIToggleButton v-for="column in columns.slice(1)" :key="column.id" variant="outline" size="sm"
      :model-value="!columnState.hidden.includes(column.id)" @update:model-value="toggleColumn(column.id)">
      {{ column.label }}
    </UIToggleButton>
  </div>
  <DataTable.Provider>
    <DataTable.Root aria-label="문서 버전 목록">
      <DataTable.Header>
        <DataTable.HeaderRow>
          <DataTable.ColumnHeader v-for="column in visible" :key="column.id" :column="column.id">{{ column.label }}</DataTable.ColumnHeader>
        </DataTable.HeaderRow>
      </DataTable.Header>
      <DataTable.Body v-slot="{ row }">
        <DataTable.Cell v-for="column in visible" :key="column.id" :column="column.id">{{ row.cells[column.id] }}</DataTable.Cell>
      </DataTable.Body>
    </DataTable.Root>
  </DataTable.Provider>
</template>

<style scoped>
.example-surface__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-sm) var(--opus-space-md);
  min-block-size: var(--opus-control-height-small);
  padding-inline: var(--opus-space-xs);
  font-size: var(--opus-font-size-body-sm);
}
</style>
