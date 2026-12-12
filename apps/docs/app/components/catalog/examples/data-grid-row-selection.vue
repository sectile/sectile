<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

const tracks = [
  { kind: 'leaf', id: 't1', cells: { selected: null, title: '새벽 두 시의 골목', artist: '해무' } },
  { kind: 'leaf', id: 't2', cells: { selected: null, title: '여름밤의 편지', artist: '푸른밤' } },
  { kind: 'leaf', id: 't3', cells: { selected: null, title: '비 오는 날의 라디오', artist: '안녕 오월' } },
] as const

const grid = useDataGrid({
  source: (request) => ({
    ...request,
    rows: tracks,
    viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: tracks.length },
    visibleRowCount: { kind: 'known', value: tracks.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'selected' }, { id: 'title' }, { id: 'artist' }], headers: [] },
    removedRowIDs: [],
  }),
})
const DataGrid = createDataGridComponents(grid)
</script>

<template>
  <DataGrid.Provider>
    <DataGrid.Root aria-label="곡 선택">
      <DataGrid.Header>
        <DataGrid.HeaderRow>
          <DataGrid.ColumnHeader column="selected">선택</DataGrid.ColumnHeader>
          <DataGrid.ColumnHeader column="title">곡명</DataGrid.ColumnHeader>
          <DataGrid.ColumnHeader column="artist">아티스트</DataGrid.ColumnHeader>
        </DataGrid.HeaderRow>
      </DataGrid.Header>
      <DataGrid.Body v-slot="{ row }">
        <DataGrid.Cell column="selected">
          <DataGrid.RowSelectionControl name="track" :value="row.id" :aria-label="`${row.cells.title} 선택`" />
        </DataGrid.Cell>
        <DataGrid.Cell column="title">{{ row.cells.title }}</DataGrid.Cell>
        <DataGrid.Cell column="artist">{{ row.cells.artist }}</DataGrid.Cell>
      </DataGrid.Body>
    </DataGrid.Root>
  </DataGrid.Provider>
</template>
