<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

const tracks = [
  { kind: 'leaf', id: 't1', cells: { title: '새벽 두 시의 골목', artist: '해무', genre: '발라드' } },
  { kind: 'leaf', id: 't2', cells: { title: '여름밤의 편지', artist: '푸른밤', genre: '인디' } },
] as const

const labels = { title: '곡명', artist: '아티스트', genre: '장르' } as const

const grid = useDataGrid({
  source: request => ({
    ...request,
    rows: tracks,
    viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: tracks.length },
    visibleRowCount: { kind: 'known', value: tracks.length },
    columnSchema: {
      revision: request.columnSchemaRevision,
      columns: [
        { id: 'title', grow: 1, minSize: 160 },
        { id: 'artist', size: 120, minSize: 80, maxSize: 240 },
        { id: 'genre', size: 96, initialPin: 'end' as const },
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
    <DataGrid.Root aria-label="곡 열 구성" v-slot="{ columns }">
      <DataGrid.Header>
        <DataGrid.HeaderRow>
          <DataGrid.ColumnHeader v-for="id in columns" :key="id" :column="id" reorderable>
            {{ labels[id] }}
            <DataGrid.ColumnResizeHandle v-if="id !== 'title'" :column="id" :aria-label="`${labels[id]} 열 너비 조절`" />
          </DataGrid.ColumnHeader>
        </DataGrid.HeaderRow>
      </DataGrid.Header>
      <DataGrid.Body v-slot="{ row }">
        <DataGrid.Cell v-for="id in columns" :key="id" :column="id">{{ row.cells[id] }}</DataGrid.Cell>
      </DataGrid.Body>
    </DataGrid.Root>
  </DataGrid.Provider>
</template>
