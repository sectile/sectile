<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'

const rows = [
  { kind: 'leaf', id: 'central', cells: { branch: '중앙도서관', march: 6820, april: 7140, may: 9210, june: 9840 } },
  { kind: 'leaf', id: 'dongbaek', cells: { branch: '동백분관', march: 2430, april: 2528, may: 3110, june: 3360 } },
  { kind: 'leaf', id: 'hanbit', cells: { branch: '한빛분관', march: 2105, april: 2190, may: 2740, june: 2915 } },
  { kind: 'leaf', id: 'soopsol', cells: { branch: '솔숲어린이도서관', march: 1210, april: 1245, may: 1810, june: 2090 } },
  { kind: 'leaf', id: 'mulbit', cells: { branch: '물빛분관', march: 1620, april: 1655, may: 1970, june: 2210 } },
  { kind: 'leaf', id: 'saemal', cells: { branch: '새말분관', march: 980, april: 1012, may: 1305, june: 1490 } },
] as const
const columns = ['branch', 'march', 'april', 'may', 'june'] as const
const table = useDataTable({
  source: request => ({
    ...request, rows, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: rows.length },
    visibleRowCount: { kind: 'known', value: rows.length },
    columnSchema: {
      revision: request.columnSchemaRevision,
      columns: columns.map(id => ({ id })),
      headers: [
        { kind: 'column', id: 'branch', columnID: 'branch' },
        { kind: 'group', id: 'before', children: [
          { kind: 'column', id: 'march', columnID: 'march' },
          { kind: 'column', id: 'april', columnID: 'april' },
        ] },
        { kind: 'group', id: 'after', children: [
          { kind: 'column', id: 'may', columnID: 'may' },
          { kind: 'column', id: 'june', columnID: 'june' },
        ] },
      ],
    },
    removedRowIDs: [],
  }),
})
const DataTable = createDataTableComponents(table)
const number = new Intl.NumberFormat('ko-KR')
</script>

<template>
  <div data-opus-tabular-scroll tabindex="0" role="region" aria-label="독서의 달 행사 전후 대출 건수 스크롤 영역">
    <DataTable.Provider>
      <DataTable.Root aria-label="독서의 달 행사 전후 도서관별 대출 건수">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="branch">도서관</DataTable.ColumnHeader>
            <DataTable.ColumnHeader header="before" data-opus-tabular-align="center">행사 전</DataTable.ColumnHeader>
            <DataTable.ColumnHeader header="after" data-opus-tabular-align="center">행사 후</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="march" data-opus-tabular-align="end">3월</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="april" data-opus-tabular-align="end">4월</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="may" data-opus-tabular-align="end">5월</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="june" data-opus-tabular-align="end">6월</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body v-slot="{ row }">
          <DataTable.Cell column="branch" data-opus-tabular-primary>{{ row.cells.branch }}</DataTable.Cell>
          <DataTable.Cell v-for="month in columns.slice(1)" :key="month" :column="month" data-opus-tabular-align="end" data-opus-tabular-numeric>
            {{ number.format(Number(row.cells[month])) }}권
          </DataTable.Cell>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
  </div>
</template>
