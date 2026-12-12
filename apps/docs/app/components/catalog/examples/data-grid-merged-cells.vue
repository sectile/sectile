<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

const schedule = [
  { kind: 'leaf', id: 'mon-1', cells: { day: '월요일', time: '09:30', title: '주간 계획', place: '회의실 A' } },
  { kind: 'leaf', id: 'mon-2', cells: { day: '월요일', time: '14:00', title: '디자인 검토', place: '회의실 B' } },
  { kind: 'leaf', id: 'tue-1', cells: { day: '화요일', time: '10:00', title: '고객 인터뷰', place: '온라인' } },
  { kind: 'leaf', id: 'tue-2', cells: { day: '화요일', time: '15:00', title: '전사 공지: 사옥 점검 안내', place: null } },
] as const

const labels = { day: '요일', time: '시간', title: '일정', place: '장소' } as const

// 같은 데이터와 같은 병합 규칙으로 두 방식의 접근성 트리를 비교합니다.
function createGrid(spanSemantics: 'visual' | 'merged') {
  const grid = useDataGrid({
    spanSemantics,
    spanPolicies: { colSpan: { wide: row => row.cells['place'] === null ? 2 : 1 } },
    source: request => ({
      ...request,
      rows: schedule,
      viewRevision: request.requestID,
      matchingLeafCount: { kind: 'known', value: schedule.length },
      visibleRowCount: { kind: 'known', value: schedule.length },
      columnSchema: {
        revision: request.columnSchemaRevision,
        columns: [
          { id: 'day', size: 104, rowSpan: { kind: 'equal-adjacent' as const } },
          { id: 'time', size: 88 },
          { id: 'title', grow: 1, minSize: 180, colSpan: { kind: 'policy' as const, policy: 'wide' } },
          { id: 'place', size: 128 },
        ],
        headers: [],
      },
      removedRowIDs: [],
    }),
  })
  return createDataGridComponents(grid)
}

const Visual = createGrid('visual')
const Merged = createGrid('merged')
</script>

<template>
  <div class="example-merged">
    <section class="example-merged__grid">
      <h4>시각 병합: 가려진 셀도 접근성 트리에 남음</h4>
      <Visual.Provider>
        <Visual.Root aria-label="주간 일정, 시각 병합" v-slot="{ columns }">
          <Visual.Header>
            <Visual.HeaderRow>
              <Visual.ColumnHeader v-for="column in columns" :key="column" :column="column">{{ labels[column] }}</Visual.ColumnHeader>
            </Visual.HeaderRow>
          </Visual.Header>
          <Visual.Body v-slot="{ row }">
            <Visual.Cell v-for="column in columns" :key="column" :column="column">{{ row.cells[column] }}</Visual.Cell>
          </Visual.Body>
        </Visual.Root>
      </Visual.Provider>
    </section>
    <section class="example-merged__grid">
      <h4>의미 병합: aria-rowspan과 aria-colspan으로 안내</h4>
      <Merged.Provider>
        <Merged.Root aria-label="주간 일정, 의미 병합" v-slot="{ columns }">
          <Merged.Header>
            <Merged.HeaderRow>
              <Merged.ColumnHeader v-for="column in columns" :key="column" :column="column">{{ labels[column] }}</Merged.ColumnHeader>
            </Merged.HeaderRow>
          </Merged.Header>
          <Merged.Body v-slot="{ row }">
            <Merged.Cell v-for="column in columns" :key="column" :column="column">{{ row.cells[column] }}</Merged.Cell>
          </Merged.Body>
        </Merged.Root>
      </Merged.Provider>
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
