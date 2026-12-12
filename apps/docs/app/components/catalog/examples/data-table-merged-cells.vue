<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'

const schedule = [
  { kind: 'leaf', id: 'mon-1', cells: { day: '월요일', time: '10:00', title: '그림책 읽어 주는 시간', place: '어린이 열람실' } },
  { kind: 'leaf', id: 'mon-2', cells: { day: '월요일', time: '14:00', title: '작가와의 만남', place: '다목적실' } },
  { kind: 'leaf', id: 'tue-1', cells: { day: '화요일', time: '11:00', title: '독서 모임: 이달의 책', place: '온라인' } },
  { kind: 'leaf', id: 'tue-2', cells: { day: '화요일', time: '15:00', title: '휴관 안내: 서가 정리로 지하 자료실 이용이 제한됩니다', place: null } },
  { kind: 'leaf', id: 'wed-1', cells: { day: '수요일', time: '13:30', title: '디지털 도서관 이용 교실', place: '정보 마당' } },
] as const

// 장소가 없는 일정은 일정 칸이 장소 칸까지 이어집니다.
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
const Table = createDataTableComponents(table)
</script>

<template>
  <div data-opus-tabular-scroll tabindex="0" role="region" aria-label="이번 주 도서관 행사 스크롤 영역">
    <Table.Provider>
      <Table.Root aria-label="이번 주 도서관 행사">
        <Table.Header>
          <Table.HeaderRow>
            <Table.ColumnHeader column="day">요일</Table.ColumnHeader>
            <Table.ColumnHeader column="time">시간</Table.ColumnHeader>
            <Table.ColumnHeader column="title">일정</Table.ColumnHeader>
            <Table.ColumnHeader column="place">장소</Table.ColumnHeader>
          </Table.HeaderRow>
        </Table.Header>
        <Table.Body v-slot="{ row }">
          <Table.Cell column="day" data-opus-tabular-primary>{{ row.cells.day }}</Table.Cell>
          <Table.Cell column="time" data-opus-tabular-numeric>{{ row.cells.time }}</Table.Cell>
          <Table.Cell column="title">{{ row.cells.title }}</Table.Cell>
          <Table.Cell column="place">{{ row.cells.place }}</Table.Cell>
        </Table.Body>
      </Table.Root>
    </Table.Provider>
  </div>
</template>
