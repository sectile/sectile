<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

const tracks = [
  { kind: 'leaf', id: 't1', cells: { title: '새벽 두 시의 골목', artist: '해무' } },
  { kind: 'leaf', id: 't2', cells: { title: '여름밤의 편지', artist: '푸른밤' } },
  { kind: 'leaf', id: 't3', cells: { title: '비 오는 날의 라디오', artist: '안녕 오월' } },
] as const

const grid = useDataGrid({
  source: (request) => {
    const sort = request.query.sort.find((entry) => entry.columnID === 'title')
    const rows = sort ? [...tracks].sort((a, b) => {
      const order = a.cells.title.localeCompare(b.cells.title, 'ko')
      return sort.direction === 'ascending' ? order : -order
    }) : tracks
    return {
      ...request,
      rows,
      viewRevision: request.requestID,
      matchingLeafCount: { kind: 'known', value: tracks.length },
      visibleRowCount: { kind: 'known', value: tracks.length },
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'title', capabilities: ['sort'] }, { id: 'artist' }], headers: [] },
      removedRowIDs: [],
    }
  },
})
const DataGrid = createDataGridComponents(grid)
</script>

<template>
  <DataGrid.Provider>
    <DataGrid.Root aria-label="곡 정렬">
      <DataGrid.Header>
        <DataGrid.HeaderRow>
          <DataGrid.ColumnHeader column="title">
            <div class="example-column-heading">
              <span class="example-column-heading__label">곡명</span>
              <div class="example-column-heading__actions">
                <DataGrid.SortTrigger column="title" aria-label="곡명 정렬" />
              </div>
            </div>
          </DataGrid.ColumnHeader>
          <DataGrid.ColumnHeader column="artist">아티스트</DataGrid.ColumnHeader>
        </DataGrid.HeaderRow>
      </DataGrid.Header>
      <DataGrid.Body v-slot="{ row }">
        <DataGrid.Cell column="title">{{ row.cells.title }}</DataGrid.Cell>
        <DataGrid.Cell column="artist">{{ row.cells.artist }}</DataGrid.Cell>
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
