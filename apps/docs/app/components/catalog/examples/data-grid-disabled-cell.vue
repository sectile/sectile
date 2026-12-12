<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

const tracks = [
  { kind: 'leaf', id: 't1', cells: { title: '새벽 두 시의 골목', artist: '해무', plays: '128,400회' } },
  { kind: 'leaf', id: 't2', cells: { title: '여름밤의 편지', artist: '푸른밤', plays: '95,210회' } },
] as const

// Plays of the first track are still being counted, so the arrow keys skip that cell.
const grid = useDataGrid({
  isCellDisabled: (address) => address.rowID === 't1' && address.columnID === 'plays',
  source: (request) => ({
    ...request,
    rows: tracks,
    viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: tracks.length },
    visibleRowCount: { kind: 'known', value: tracks.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'title' }, { id: 'artist' }, { id: 'plays' }], headers: [] },
    removedRowIDs: [],
  }),
})
const DataGrid = createDataGridComponents(grid)
</script>

<template>
  <DataGrid.Provider>
    <DataGrid.Root aria-label="집계 중인 재생 수">
      <DataGrid.Header>
        <DataGrid.HeaderRow>
          <DataGrid.ColumnHeader column="title">곡명</DataGrid.ColumnHeader>
          <DataGrid.ColumnHeader column="artist">아티스트</DataGrid.ColumnHeader>
          <DataGrid.ColumnHeader column="plays">재생 수</DataGrid.ColumnHeader>
        </DataGrid.HeaderRow>
      </DataGrid.Header>
      <DataGrid.Body v-slot="{ row }">
        <DataGrid.Cell column="title">{{ row.cells.title }}</DataGrid.Cell>
        <DataGrid.Cell column="artist">{{ row.cells.artist }}</DataGrid.Cell>
        <DataGrid.Cell column="plays" :disabled="row.id === 't1'">{{ row.id === 't1' ? '집계 중' : row.cells.plays }}</DataGrid.Cell>
      </DataGrid.Body>
    </DataGrid.Root>
  </DataGrid.Provider>
</template>
