<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

const tracks = [
  { kind: 'leaf', id: 'track-0001', cells: { title: '늦가을의 노래', artist: '해무' } },
  { kind: 'leaf', id: 'track-0002', cells: { title: '우리가 걷던 거리', artist: '푸른밤' } },
  { kind: 'leaf', id: 'track-0003', cells: { title: '새벽 두 시의 골목', artist: '안녕 오월' } },
] as const

const releases: Readonly<Record<string, string>> = {
  'track-0001': '2024년 11월 8일 발매, 템포 93bpm',
  'track-0002': '2023년 4월 21일 발매, 템포 76bpm',
  'track-0003': '2025년 9월 5일 발매, 템포 112bpm',
}

const emit = defineEmits<{ queue: [trackID: string] }>()

const grid = useDataGrid({
  source: request => ({
    ...request, rows: tracks, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: tracks.length },
    visibleRowCount: { kind: 'known', value: tracks.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'title' }, { id: 'artist' }], headers: [] },
    removedRowIDs: [],
  }),
  defaultDetailExpansion: ['track-0002'],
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
        </DataGrid.HeaderRow>
      </DataGrid.Header>
      <DataGrid.Body>
        <template #default="{ row }">
          <DataGrid.Cell column="title">
            <DataGrid.DetailDisclosure :aria-label="`${row.cells.title} 곡 정보`">
              <ChevronRight aria-hidden="true" />
            </DataGrid.DetailDisclosure>
            {{ row.cells.title }}
          </DataGrid.Cell>
          <DataGrid.Cell column="artist">{{ row.cells.artist }}</DataGrid.Cell>
        </template>
        <template #detail="{ row }">
          <span>{{ releases[row.id] }}</span>
          <UIButton size="sm" variant="outline" @click="emit('queue', row.id)">다음에 재생</UIButton>
        </template>
      </DataGrid.Body>
    </DataGrid.Root>
  </DataGrid.Provider>
</template>
