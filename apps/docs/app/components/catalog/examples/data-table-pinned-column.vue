<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'

const periods = ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월'] as const
const rows = [
  { kind: 'leaf', id: 'web', cells: { channel: '웹', periods: [630, 720, 850, 970, 1010, 1120, 1080, 1150] } },
  { kind: 'leaf', id: 'app', cells: { channel: '앱', periods: [410, 490, 530, 600, 710, 760, 810, 940] } },
  { kind: 'leaf', id: 'other', cells: { channel: '제휴', periods: [230, 235, 270, 250, 280, 310, 320, 340] } },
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
const Table = createDataTableComponents(table)
const number = new Intl.NumberFormat('ko-KR')
</script>

<template>
  <div class="example-surface">
    <div class="example-surface__bar"><strong>채널별 월간 요청</strong><span>1–8월 요청 건수와 합계</span></div>
    <div data-opus-tabular-scroll tabindex="0" role="region" aria-label="월간 요청 가로 스크롤">
      <Table.Provider>
        <Table.Root aria-label="채널별 월간 요청">
          <Table.Header>
            <Table.HeaderRow>
              <Table.ColumnHeader column="channel">채널</Table.ColumnHeader>
              <Table.ColumnHeader v-for="period in periods" :key="period" :column="period" data-opus-tabular-align="end">
                {{ period }}
              </Table.ColumnHeader>
              <Table.ColumnHeader column="total" data-opus-tabular-align="end">합계</Table.ColumnHeader>
            </Table.HeaderRow>
          </Table.Header>
          <Table.Body v-slot="{ row }">
            <Table.Cell column="channel" data-opus-tabular-primary>{{ row.cells.channel }}</Table.Cell>
            <Table.Cell v-for="period in periods" :key="period" :column="period" data-opus-tabular-numeric data-opus-tabular-align="end">
              {{ number.format(row.cells[period]) }}
            </Table.Cell>
            <Table.Cell column="total" data-opus-tabular-numeric data-opus-tabular-primary data-opus-tabular-align="end">
              {{ number.format(row.cells.total) }}
            </Table.Cell>
          </Table.Body>
        </Table.Root>
      </Table.Provider>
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
