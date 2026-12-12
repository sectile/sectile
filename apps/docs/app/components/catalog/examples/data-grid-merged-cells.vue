<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

// Tracks sit next to each other by genre. A track without a known artist has no value for the artist column.
const tracks = [
  { kind: 'leaf', id: 'ac-1', cells: { genre: '어쿠스틱', title: '늦가을의 노래', artist: '해무', length: '3:34' } },
  { kind: 'leaf', id: 'ac-2', cells: { genre: '어쿠스틱', title: '우리가 걷던 거리', artist: '푸른밤', length: '4:02' } },
  { kind: 'leaf', id: 'jz-1', cells: { genre: '재즈', title: '새벽 두 시의 골목', artist: '안녕 오월', length: '5:12' } },
  { kind: 'leaf', id: 'jz-2', cells: { genre: '재즈', title: '비 오는 날의 라디오', artist: '소금유리', length: '4:45' } },
  { kind: 'leaf', id: 'cp-1', cells: { genre: '시티팝', title: '여름밤의 바다', artist: '네온 파인', length: '3:51' } },
  { kind: 'leaf', id: 'cp-2', cells: { genre: '시티팝', title: '마지막 계절의 정류장', artist: null, length: '4:20' } },
] as const

const labels = { genre: '장르', title: '곡명', artist: '아티스트', length: '길이' } as const

// 같은 데이터와 같은 병합 규칙으로 두 방식의 접근성 트리를 비교합니다.
function createGrid(spanSemantics: 'visual' | 'merged') {
  const grid = useDataGrid({
    spanSemantics,
    spanPolicies: { colSpan: { wide: row => row.cells['artist'] === null ? 2 : 1 } },
    source: request => ({
      ...request,
      rows: tracks,
      viewRevision: request.requestID,
      matchingLeafCount: { kind: 'known', value: tracks.length },
      visibleRowCount: { kind: 'known', value: tracks.length },
      columnSchema: {
        revision: request.columnSchemaRevision,
        columns: [
          { id: 'genre', size: 104, rowSpan: { kind: 'equal-adjacent' as const } },
          { id: 'title', grow: 1, minSize: 180, colSpan: { kind: 'policy' as const, policy: 'wide' } },
          { id: 'artist', size: 128 },
          { id: 'length', size: 72 },
        ],
        headers: [],
      },
      removedRowIDs: [],
    }),
  })
  return createDataGridComponents(grid)
}

// Two grids over the same tracks, so the example names each by what it demonstrates.
const VisualDataGrid = createGrid('visual')
const MergedDataGrid = createGrid('merged')
</script>

<template>
  <div class="example-merged">
    <section class="example-merged__grid">
      <h4>시각 병합: 가려진 셀도 접근성 트리에 남음</h4>
      <VisualDataGrid.Provider>
        <VisualDataGrid.Root aria-label="플레이리스트, 시각 병합" v-slot="{ columns }">
          <VisualDataGrid.Header>
            <VisualDataGrid.HeaderRow>
              <VisualDataGrid.ColumnHeader v-for="column in columns" :key="column" :column="column">{{ labels[column] }}</VisualDataGrid.ColumnHeader>
            </VisualDataGrid.HeaderRow>
          </VisualDataGrid.Header>
          <VisualDataGrid.Body v-slot="{ row }">
            <VisualDataGrid.Cell v-for="column in columns" :key="column" :column="column">{{ row.cells[column] }}</VisualDataGrid.Cell>
          </VisualDataGrid.Body>
        </VisualDataGrid.Root>
      </VisualDataGrid.Provider>
    </section>
    <section class="example-merged__grid">
      <h4>의미 병합: aria-rowspan과 aria-colspan으로 안내</h4>
      <MergedDataGrid.Provider>
        <MergedDataGrid.Root aria-label="플레이리스트, 의미 병합" v-slot="{ columns }">
          <MergedDataGrid.Header>
            <MergedDataGrid.HeaderRow>
              <MergedDataGrid.ColumnHeader v-for="column in columns" :key="column" :column="column">{{ labels[column] }}</MergedDataGrid.ColumnHeader>
            </MergedDataGrid.HeaderRow>
          </MergedDataGrid.Header>
          <MergedDataGrid.Body v-slot="{ row }">
            <MergedDataGrid.Cell v-for="column in columns" :key="column" :column="column">{{ row.cells[column] }}</MergedDataGrid.Cell>
          </MergedDataGrid.Body>
        </MergedDataGrid.Root>
      </MergedDataGrid.Provider>
    </section>
  </div>
</template>

<style scoped>
.example-merged {
  display: grid;
  gap: var(--opus-space-lg);
}

.example-merged__grid {
  display: grid;
  gap: var(--opus-space-xs);
  min-inline-size: 0;
}

.example-merged__grid h4 {
  margin: 0;
  font-size: var(--opus-font-size-body-sm);
  font-weight: 650;
}
</style>
