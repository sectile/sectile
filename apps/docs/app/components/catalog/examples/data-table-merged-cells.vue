<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'

const schedule = [
  { kind: 'leaf', id: 'mon-1', cells: { day: '월요일', time: '10:00', title: '그림책 읽어 주는 시간', place: '어린이 열람실' } },
  { kind: 'leaf', id: 'mon-2', cells: { day: '월요일', time: '14:00', title: '작가와의 만남', place: '다목적실' } },
  { kind: 'leaf', id: 'tue-1', cells: { day: '화요일', time: '11:00', title: '독서 모임: 이달의 책', place: '온라인' } },
  { kind: 'leaf', id: 'tue-2', cells: { day: '화요일', time: '15:00', title: '휴관 안내: 서가 정리로 지하 자료실 이용이 제한됩니다', place: null } },
  { kind: 'leaf', id: 'wed-1', cells: { day: '수요일', time: '13:30', title: '디지털 도서관 이용 교실', place: '정보 마당' } },
  { kind: 'leaf', id: 'wed-2', cells: { day: '수요일', time: '16:00', title: '손글씨로 쓰는 독서 노트', place: '문화 교실' } },
  { kind: 'leaf', id: 'thu-1', cells: { day: '목요일', time: '10:30', title: '영유아 책놀이', place: '어린이 열람실' } },
  { kind: 'leaf', id: 'thu-2', cells: { day: '목요일', time: '19:00', title: '야간 개관 안내: 오늘은 밤 열 시까지 모든 열람실을 이용할 수 있습니다', place: null } },
] as const

// An event without a place lets its title cell continue over the place column.
const table = useDataTable({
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
        { id: 'day', size: 112, rowSpan: { kind: 'equal-adjacent' as const } },
        { id: 'time', size: 96 },
        { id: 'title', grow: 1, minSize: 200, colSpan: { kind: 'policy' as const, policy: 'wide' } },
        { id: 'place', size: 140 },
      ],
      headers: [],
    },
    removedRowIDs: [],
  }),
})
const DataTable = createDataTableComponents(table)
</script>

<template>
  <div data-opus-tabular-scroll tabindex="0" role="region" aria-label="이번 주 도서관 행사 스크롤 영역">
    <DataTable.Provider>
      <DataTable.Root aria-label="이번 주 도서관 행사">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="day">요일</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="time">시간</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="title">일정</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="place">장소</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body v-slot="{ row }">
          <DataTable.Cell column="day" data-opus-tabular-primary>{{ row.cells.day }}</DataTable.Cell>
          <DataTable.Cell column="time" data-opus-tabular-numeric>{{ row.cells.time }}</DataTable.Cell>
          <DataTable.Cell column="title">{{ row.cells.title }}</DataTable.Cell>
          <DataTable.Cell column="place">{{ row.cells.place }}</DataTable.Cell>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
  </div>
</template>
