<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'

const periods = ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월'] as const
const rows = [
  { kind: 'leaf', id: 'central', cells: { channel: '중앙도서관', periods: [6320, 6720, 7850, 8970, 9010, 9120, 8080, 9150] } },
  { kind: 'leaf', id: 'baekdong', cells: { channel: '동백분관', periods: [2410, 2490, 2530, 2600, 3010, 3160, 2810, 3140] } },
  { kind: 'leaf', id: 'hanbit', cells: { channel: '한빛분관', periods: [1230, 1235, 1270, 1250, 1480, 1510, 1320, 1540] } },
] as const
const table = useDataTable({
  source: request => ({
    ...request,
    rows: rows.map(row => ({
      ...row, cells: {
        channel: row.cells.channel,
        ...Object.fromEntries(periods.map((period, index) => [period, row.cells.periods[index]!])) as Record<(typeof periods)[number], number>,
        total: row.cells.periods.reduce((sum, value) => sum + value, 0),
      },
    })),
    viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: rows.length },
    visibleRowCount: { kind: 'known', value: rows.length },
    columnSchema: {
      revision: request.columnSchemaRevision,
      columns: [
        { id: 'channel', size: 112, initialPin: 'start' as const },
        ...periods.map(id => ({ id, size: 104 })),
        { id: 'total', size: 112, initialPin: 'end' as const },
      ],
      headers: [],
    },
    removedRowIDs: [],
  }),
})
const DataTable = createDataTableComponents(table)
const number = new Intl.NumberFormat('ko-KR')
</script>

<template>
  <div class="example-surface">
    <div class="example-surface__bar"><strong>도서관별 월간 대출</strong><span>1–8월 대출 건수와 합계</span></div>
    <div data-opus-tabular-scroll tabindex="0" role="region" aria-label="월간 대출 가로 스크롤">
      <DataTable.Provider>
        <DataTable.Root aria-label="도서관별 월간 대출">
          <DataTable.Header>
            <DataTable.HeaderRow>
              <DataTable.ColumnHeader column="channel">도서관</DataTable.ColumnHeader>
              <DataTable.ColumnHeader v-for="period in periods" :key="period" :column="period" data-opus-tabular-align="end">
                {{ period }}
              </DataTable.ColumnHeader>
              <DataTable.ColumnHeader column="total" data-opus-tabular-align="end">합계</DataTable.ColumnHeader>
            </DataTable.HeaderRow>
          </DataTable.Header>
          <DataTable.Body v-slot="{ row }">
            <DataTable.Cell column="channel" data-opus-tabular-primary>{{ row.cells.channel }}</DataTable.Cell>
            <DataTable.Cell v-for="period in periods" :key="period" :column="period" data-opus-tabular-numeric data-opus-tabular-align="end">
              {{ number.format(row.cells[period]) }}
            </DataTable.Cell>
            <DataTable.Cell column="total" data-opus-tabular-numeric data-opus-tabular-primary data-opus-tabular-align="end">
              {{ number.format(row.cells.total) }}
            </DataTable.Cell>
          </DataTable.Body>
        </DataTable.Root>
      </DataTable.Provider>
    </div>
  </div>
</template>

<style scoped>
.example-surface {
  --example-surface-padding: var(--opus-space-sm);
  --example-surface-radius: var(--opus-radius-lg);

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--example-surface-padding);
  min-inline-size: 0;
  padding: var(--example-surface-padding);
  border: 1px solid var(--opus-color-divider);
  border-radius: var(--example-surface-radius);
  background: var(--opus-color-surface-readonly);
}

.example-surface__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-sm) var(--opus-space-md);
  min-block-size: var(--opus-control-height-small);
  padding-inline: var(--opus-space-xs);
  font-size: var(--opus-font-size-body-sm);
}
</style>
