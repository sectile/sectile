<script setup lang="ts">
import { Ellipsis } from '@lucide/vue'
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

const tracks = [
  { kind: 'leaf', id: 'track-0001', cells: { title: '늦가을의 노래', artist: '해무', plays: 869662, actions: null } },
  { kind: 'leaf', id: 'track-0002', cells: { title: '우리가 걷던 거리', artist: '푸른밤', plays: 214380, actions: null } },
  { kind: 'leaf', id: 'track-0003', cells: { title: '새벽 두 시의 골목', artist: '안녕 오월', plays: 64471, actions: null } },
] as const

const actions = [
  { id: 'queue', parentID: null, label: '다음에 재생' },
  { id: 'save', parentID: null, label: '내 보관함에 담기' },
  { id: 'hide', parentID: null, label: '이 곡 숨기기', tone: 'danger' as const, separatorBefore: true },
]

// The application receives the row ID and the action; the grid holds no state for the menu.
const emit = defineEmits<{ action: [rowID: string, actionID: string] }>()

const number = new Intl.NumberFormat('ko-KR')

const grid = useDataGrid({
  source: request => ({
    ...request, rows: tracks, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: tracks.length },
    visibleRowCount: { kind: 'known', value: tracks.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'title' }, { id: 'artist' }, { id: 'plays' }, { id: 'actions' }], headers: [] },
    removedRowIDs: [],
  }),
})

const DataGrid = createDataGridComponents(grid)
</script>

<template>
  <DataGrid.Provider>
    <DataGrid.Root aria-label="곡 목록">
      <DataGrid.Header>
        <DataGrid.HeaderRow>
          <DataGrid.ColumnHeader column="title">곡명</DataGrid.ColumnHeader>
          <DataGrid.ColumnHeader column="artist">아티스트</DataGrid.ColumnHeader>
          <DataGrid.ColumnHeader column="plays" data-opus-tabular-align="end">재생 수</DataGrid.ColumnHeader>
          <DataGrid.ColumnHeader column="actions" data-opus-tabular-align="end">작업</DataGrid.ColumnHeader>
        </DataGrid.HeaderRow>
      </DataGrid.Header>
      <DataGrid.Body v-slot="{ row }">
        <DataGrid.Cell column="title">{{ row.cells.title }}</DataGrid.Cell>
        <DataGrid.Cell column="artist">{{ row.cells.artist }}</DataGrid.Cell>
        <DataGrid.Cell column="plays" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ number.format(row.cells.plays) }}회</DataGrid.Cell>
        <DataGrid.Cell column="actions" data-opus-tabular-align="end">
          <UIMenuButton :items="actions" @invoke="id => emit('action', row.id, id)">
            <template #trigger>
              <UIButton size="sm" variant="ghost" :icon="Ellipsis" :label="`${row.cells.title} 작업`" />
            </template>
          </UIMenuButton>
        </DataGrid.Cell>
      </DataGrid.Body>
    </DataGrid.Root>
  </DataGrid.Provider>
</template>
