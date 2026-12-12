<script setup lang="ts">
import { createDataGridComponents, useDataGrid, useDataGridContext } from '@sectile/opus'
import { defineComponent, h } from 'vue'

const tracks = [
  { kind: 'leaf', id: 't1', cells: { title: '새벽 두 시의 골목', artist: '해무', genre: '발라드' } },
  { kind: 'leaf', id: 't2', cells: { title: '여름밤의 편지', artist: '푸른밤', genre: '인디' } },
  { kind: 'leaf', id: 't3', cells: { title: '비 오는 날의 라디오', artist: '안녕 오월', genre: '어쿠스틱' } },
] as const
const labels: Readonly<Record<string, string>> = { title: '곡명', artist: '아티스트', genre: '장르' }

const data = useDataGrid({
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
const DataGrid = createDataGridComponents(data)

// The current target is a cell or a detail row; only a cell address carries a column, so narrow with `in`.
const CursorSummary = defineComponent({
  setup() {
    const { snapshot } = useDataGridContext()
    return () => {
      const current = snapshot.value.cursor.current
      const address = current && 'columnID' in current ? current : null
      const row = tracks.find(track => track.id === address?.rowID)
      return h('p', { 'aria-live': 'polite' }, row && address ? `${row.cells.title}의 ${labels[address.columnID]} 셀` : '현재 셀 없음')
    }
  },
})
</script>

<template>
  <div>
    <DataGrid.Provider>
      <DataGrid.Root aria-label="현재 셀 관찰">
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
      <CursorSummary />
    </DataGrid.Provider>
  </div>
</template>
