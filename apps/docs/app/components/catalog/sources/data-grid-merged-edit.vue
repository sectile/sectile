<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

const message = defineModel<string>('message', { default: '일정이나 장소 셀에서 Enter를 눌러 보세요.' })

let schedule = [
  { kind: 'leaf' as const, id: 'mon-1', cells: { day: '월요일', title: '주간 계획', place: '회의실 A' } },
  { kind: 'leaf' as const, id: 'mon-2', cells: { day: '월요일', title: '디자인 검토', place: '회의실 B' } },
  { kind: 'leaf' as const, id: 'tue-1', cells: { day: '화요일', title: '전사 공지: 사옥 점검 안내', place: null as string | null } },
]

const grid = useDataGrid({
  // 장소가 비어 있는 행은 일정 셀이 장소 열까지 차지합니다.
  spanPolicies: { colSpan: { wide: row => row.cells['place'] === null ? 2 : 1 } },
  source: request => ({
    ...request, rows: schedule, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: schedule.length },
    visibleRowCount: { kind: 'known', value: schedule.length },
    columnSchema: {
      revision: request.columnSchemaRevision,
      columns: [
        { id: 'day', size: 104, capabilities: ['edit'], rowSpan: { kind: 'equal-adjacent' as const } },
        { id: 'title', grow: 1, minSize: 180, capabilities: ['edit'], colSpan: { kind: 'policy' as const, policy: 'wide' } },
        { id: 'place', size: 128, capabilities: ['edit'] },
      ],
      headers: [],
    },
    removedRowIDs: [],
  }),
  commitValue: ({ changes }) => {
    for (const { cell, value } of changes) {
      schedule = schedule.map(row => row.id === cell.rowID ? { ...row, cells: { ...row.cells, [cell.columnID]: value } } : row)
      message.value = `${cell.columnID} 열을 ${String(value)}(으)로 저장했습니다.`
    }
    grid.reload()
  },
})

const DataGrid = createDataGridComponents(grid)

const labels = { day: '요일', title: '일정', place: '장소' } as const
</script>

<template>
  <DataGrid.Provider>
    <DataGrid.Root aria-label="주간 일정">
      <DataGrid.Header>
        <DataGrid.HeaderRow>
          <DataGrid.ColumnHeader column="day">{{ labels.day }}</DataGrid.ColumnHeader>
          <DataGrid.ColumnHeader column="title">{{ labels.title }}</DataGrid.ColumnHeader>
          <DataGrid.ColumnHeader column="place">{{ labels.place }}</DataGrid.ColumnHeader>
        </DataGrid.HeaderRow>
      </DataGrid.Header>
      <DataGrid.Body v-slot="{ row }">
        <!-- 위아래로 합친 요일 셀은 읽기 전용이라 편집이 시작되지 않습니다. -->
        <DataGrid.Cell column="day">{{ row.cells.day }}</DataGrid.Cell>
        <!-- 두 열에 걸친 일정 셀을 편집하면 일정 열의 값이 바뀝니다. -->
        <DataGrid.Cell column="title">
          <UITabularTextEditor column="title" required :aria-label="`${row.cells.title} 일정`" />
          <UITabularEditTrigger :aria-label="`${row.cells.title} 일정 편집`" @click="grid.dispatch({ type: 'begin-edit', cell: { rowID: row.id, columnID: 'title' } })">
            {{ row.cells.title }}
          </UITabularEditTrigger>
        </DataGrid.Cell>
        <DataGrid.Cell column="place">
          <UITabularTextEditor column="place" :aria-label="`${row.cells.title} 장소`" />
          <UITabularEditTrigger :aria-label="`${row.cells.title} 장소 편집`" @click="grid.dispatch({ type: 'begin-edit', cell: { rowID: row.id, columnID: 'place' } })">
            {{ row.cells.place ?? '' }}
          </UITabularEditTrigger>
        </DataGrid.Cell>
      </DataGrid.Body>
    </DataGrid.Root>
  </DataGrid.Provider>
</template>
