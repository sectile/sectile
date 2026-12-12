<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'
import { ArrowLeft, ArrowRight } from '@lucide/vue'
import { computed, watchEffect } from 'vue'

const columns = ['band', 'app', 'web', 'speaker'] as const

const labels = { band: '시간대', app: '모바일 앱', web: '웹', speaker: '스마트 스피커' }

const rows = [
  { kind: 'leaf', id: 'commute-morning', cells: { band: '출근길 (6시에서 9시)', app: 18420, web: 2310, speaker: 960 } },
  { kind: 'leaf', id: 'lunch', cells: { band: '점심 (11시에서 13시)', app: 9870, web: 6145, speaker: 1280 } },
  { kind: 'leaf', id: 'commute-evening', cells: { band: '퇴근길 (17시에서 20시)', app: 21560, web: 4090, speaker: 2735 } },
] as const

const number = new Intl.NumberFormat('ko-KR')

const grid = useDataGrid({
  defaultCursor: { current: { rowID: 'commute-morning', columnID: 'band' } },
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
    <DataGrid.Root aria-label="기기별 시간대 재생 수">
      <DataGrid.Header>
        <DataGrid.HeaderRow>
          <DataGrid.ColumnHeader v-for="column in columns" :key="column" :column="column" :data-opus-tabular-align="column === 'band' ? undefined : 'end'">{{ labels[column] }}</DataGrid.ColumnHeader>
        </DataGrid.HeaderRow>
      </DataGrid.Header>
      <DataGrid.Body v-slot="{ row }">
        <DataGrid.Cell v-for="column in columns" :key="column" :column="column"
          :data-opus-tabular-align="column === 'band' ? undefined : 'end'" :data-opus-tabular-numeric="column === 'band' ? undefined : ''"
          :aria-current="cursor?.rowID === row.id && cursor.columnID === column ? 'true' : undefined">
          {{ column === 'band' ? row.cells[column] : `${number.format(row.cells[column])}회` }}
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
