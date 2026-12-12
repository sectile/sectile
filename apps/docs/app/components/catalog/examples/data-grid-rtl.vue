<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

const tracks = [
  { kind: 'leaf', id: 't1', cells: { title: '새벽 두 시의 골목', artist: '해무', genre: '발라드' } },
  { kind: 'leaf', id: 't2', cells: { title: '여름밤의 편지', artist: '푸른밤', genre: '인디' } },
  { kind: 'leaf', id: 't3', cells: { title: '비 오는 날의 라디오', artist: '안녕 오월', genre: '어쿠스틱' } },
] as const

const grid = useDataGrid({
  source: (request) => ({
    ...request,
    rows: tracks,
    viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: tracks.length },
    visibleRowCount: { kind: 'known', value: tracks.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'title' }, { id: 'artist' }, { id: 'genre' }], headers: [] },
    removedRowIDs: [],
  }),
})
const DataGrid = createDataGridComponents(grid)
</script>

<template>
  <!-- In a right to left host the first column sits at the right and ← moves to the next column. -->
  <UIHostProvider direction="rtl">
    <div dir="rtl">
      <DataGrid.Provider>
        <DataGrid.Root aria-label="오른쪽에서 왼쪽으로 표시한 곡 목록">
          <DataGrid.Header>
            <DataGrid.HeaderRow>
              <DataGrid.ColumnHeader column="title">곡명</DataGrid.ColumnHeader>
              <DataGrid.ColumnHeader column="artist">아티스트</DataGrid.ColumnHeader>
              <DataGrid.ColumnHeader column="genre">장르</DataGrid.ColumnHeader>
            </DataGrid.HeaderRow>
          </DataGrid.Header>
          <DataGrid.Body v-slot="{ row }">
            <DataGrid.Cell column="title">{{ row.cells.title }}</DataGrid.Cell>
            <DataGrid.Cell column="artist">{{ row.cells.artist }}</DataGrid.Cell>
            <DataGrid.Cell column="genre">{{ row.cells.genre }}</DataGrid.Cell>
          </DataGrid.Body>
        </DataGrid.Root>
      </DataGrid.Provider>
    </div>
  </UIHostProvider>
</template>
