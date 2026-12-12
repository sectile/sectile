<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'
import { watch } from 'vue'

// Each change of `updateRequest` brings in a new count, like the next result of a service the page polls.
const { updateRequest = 0 } = defineProps<{ updateRequest?: number }>()

let rows = ['새벽의 도서관', '골목길 지도 읽기', '바다를 건너는 새', '느리게 걷는 계절', '달빛 아래의 수학', '처음 배우는 제빵'].map((title, index) => ({
  // The rank column has no data of its own: the cell shows the row's position, so its value stays null.
  id: title, kind: 'leaf' as const, cells: { rank: null, title, loans: 220 - index * 12 },
}))

const updateCount = defineModel<number>('updateCount', { default: 0 })

const table = useDataTable({
  source: request => ({
    ...request, rows, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: rows.length },
    visibleRowCount: { kind: 'known', value: rows.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'rank' }, { id: 'title' }, { id: 'loans' }], headers: [] },
    removedRowIDs: [],
  }),
})

const DataTable = createDataTableComponents(table)

watch(() => updateRequest, () => {
  updateCount.value++
  rows = rows.map((row, index) => ({
    ...row, cells: { ...row.cells, loans: row.cells.loans + ((index * 29 + updateCount.value * 31) % 83) },
  })).sort((a, b) => b.cells.loans - a.cells.loans)
  table.reload()
})
</script>

<template>
  <div data-opus-tabular-scroll tabindex="0" role="region" aria-label="이번 주 인기 도서 순위 스크롤 영역">
    <DataTable.Provider>
      <DataTable.Root aria-label="이번 주 인기 도서 순위">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="rank" data-opus-tabular-align="end">순위</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="loans" data-opus-tabular-align="end">대출 건수</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body manual v-slot="{ rows: ranked }">
          <UITabularRows>
            <DataTable.Row v-for="(row, index) in ranked" :key="row.id" :row-i-d="row.id">
              <DataTable.Cell :row-i-d="row.id" column="rank" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ index + 1 }}</DataTable.Cell>
              <DataTable.Cell :row-i-d="row.id" column="title" data-opus-tabular-primary>{{ row.cells.title }}</DataTable.Cell>
              <DataTable.Cell :row-i-d="row.id" column="loans" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.loans }}회</DataTable.Cell>
            </DataTable.Row>
          </UITabularRows>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
  </div>
</template>
