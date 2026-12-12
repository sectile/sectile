<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'

const rows = [
  { kind: 'leaf', id: 'central', cells: { branch: '중앙도서관', march: 6820, april: 7140, may: 9210, june: 9840 } },
  { kind: 'leaf', id: 'baekdong', cells: { branch: '동백분관', march: 2430, april: 2528, may: 3110, june: 3360 } },
  { kind: 'leaf', id: 'soopsol', cells: { branch: '솔숲어린이도서관', march: 1210, april: 1245, may: 1810, june: 2090 } },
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
        { kind: 'group', id: 'baseline', children: [
          { kind: 'column', id: 'march', columnID: 'march' },
          { kind: 'column', id: 'april', columnID: 'april' },
        ] },
        { kind: 'group', id: 'experiment', children: [
          { kind: 'column', id: 'may', columnID: 'may' },
          { kind: 'column', id: 'june', columnID: 'june' },
        ] },
      ],
    },
    removedRowIDs: [],
  }),
})
const Table = createDataTableComponents(table)
const number = new Intl.NumberFormat('ko-KR')
</script>

<template>
  <Table.Provider>
  <Table.Root aria-label="독서의 달 행사 전후 도서관별 대출 건수">
    <Table.Header>
      <Table.HeaderRow>
        <Table.ColumnHeader column="branch">도서관</Table.ColumnHeader>
        <Table.ColumnHeader header="baseline">행사 전</Table.ColumnHeader>
        <Table.ColumnHeader header="experiment">행사 후</Table.ColumnHeader>
      </Table.HeaderRow>
      <Table.HeaderRow>
        <Table.ColumnHeader column="march">3월</Table.ColumnHeader>
        <Table.ColumnHeader column="april">4월</Table.ColumnHeader>
        <Table.ColumnHeader column="may">5월</Table.ColumnHeader>
        <Table.ColumnHeader column="june">6월</Table.ColumnHeader>
      </Table.HeaderRow>
    </Table.Header>
    <Table.Body v-slot="{ row }">
      <Table.Cell column="branch">{{ row.cells.branch }}</Table.Cell>
      <Table.Cell v-for="month in columns.slice(1)" :key="month" :column="month" data-opus-tabular-numeric>
        {{ number.format(Number(row.cells[month])) }}
      </Table.Cell>
    </Table.Body>
  </Table.Root>
  </Table.Provider>
</template>
