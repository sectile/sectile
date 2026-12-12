<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

const message = defineModel<string>('message', { default: '곡명이나 아티스트 셀에서 Enter를 눌러 보세요.' })

const labels = { genre: '장르', title: '곡명', artist: '아티스트' } as const

let tracks = [
  { kind: 'leaf' as const, id: 'ac-1', cells: { genre: '어쿠스틱', title: '늦가을의 노래', artist: '해무' as string | null } },
  { kind: 'leaf' as const, id: 'ac-2', cells: { genre: '어쿠스틱', title: '우리가 걷던 거리', artist: '푸른밤' as string | null } },
  { kind: 'leaf' as const, id: 'cp-1', cells: { genre: '시티팝', title: '마지막 계절의 정류장', artist: null as string | null } },
]

const grid = useDataGrid({
  // 아티스트가 비어 있는 곡은 곡명 셀이 아티스트 열까지 차지합니다.
  spanPolicies: { colSpan: { wide: row => row.cells['artist'] === null ? 2 : 1 } },
  source: request => ({
    ...request, rows: tracks, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: tracks.length },
    visibleRowCount: { kind: 'known', value: tracks.length },
    columnSchema: {
      revision: request.columnSchemaRevision,
      columns: [
        { id: 'genre', size: 104, capabilities: ['edit'], rowSpan: { kind: 'equal-adjacent' as const } },
        { id: 'title', grow: 1, minSize: 180, capabilities: ['edit'], colSpan: { kind: 'policy' as const, policy: 'wide' } },
        { id: 'artist', size: 128, capabilities: ['edit'] },
      ],
      headers: [],
    },
    removedRowIDs: [],
  }),
  commitValue: ({ changes }) => {
    for (const { cell, value } of changes) {
      tracks = tracks.map(row => row.id === cell.rowID ? { ...row, cells: { ...row.cells, [cell.columnID]: value } } : row)
      message.value = `${labels[cell.columnID as keyof typeof labels]}을(를) ${String(value)}(으)로 저장했습니다.`
    }
    grid.reload()
  },
})

const DataGrid = createDataGridComponents(grid)
</script>

<template>
  <DataGrid.Provider>
    <DataGrid.Root aria-label="플레이리스트">
      <DataGrid.Header>
        <DataGrid.HeaderRow>
          <DataGrid.ColumnHeader column="genre">{{ labels.genre }}</DataGrid.ColumnHeader>
          <DataGrid.ColumnHeader column="title">{{ labels.title }}</DataGrid.ColumnHeader>
          <DataGrid.ColumnHeader column="artist">{{ labels.artist }}</DataGrid.ColumnHeader>
        </DataGrid.HeaderRow>
      </DataGrid.Header>
      <DataGrid.Body v-slot="{ row }">
        <!-- 위아래로 합친 장르 셀은 읽기 전용이라 편집이 시작되지 않습니다. -->
        <DataGrid.Cell column="genre">{{ row.cells.genre }}</DataGrid.Cell>
        <!-- 두 열에 걸친 곡명 셀을 편집하면 곡명 열의 값이 바뀝니다. -->
        <DataGrid.Cell column="title">
          <UITabularTextEditor column="title" required :aria-label="`${row.cells.title} 곡명`" />
          <UITabularEditTrigger :aria-label="`${row.cells.title} 곡명 편집`" @click="grid.dispatch({ type: 'begin-edit', cell: { rowID: row.id, columnID: 'title' } })">
            {{ row.cells.title }}
          </UITabularEditTrigger>
        </DataGrid.Cell>
        <DataGrid.Cell column="artist">
          <UITabularTextEditor column="artist" :aria-label="`${row.cells.title} 아티스트`" />
          <UITabularEditTrigger :aria-label="`${row.cells.title} 아티스트 편집`" @click="grid.dispatch({ type: 'begin-edit', cell: { rowID: row.id, columnID: 'artist' } })">
            {{ row.cells.artist ?? '' }}
          </UITabularEditTrigger>
        </DataGrid.Cell>
      </DataGrid.Body>
    </DataGrid.Root>
  </DataGrid.Provider>
</template>
