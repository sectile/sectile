<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'

const compact = defineModel<boolean>('compact', { default: false })

const rows = [18, 54, 32, 9, 68, 41].map((count, index) => ({
  id: String(index), kind: 'leaf' as const, cells: { hour: `${9 + index}:00`, count },
}))

const table = useDataTable({
  source: request => ({
    ...request, rows, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: rows.length },
    visibleRowCount: { kind: 'known', value: rows.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'hour' }, { id: 'count' }], headers: [] },
    removedRowIDs: [],
  }),
})

const Table = createDataTableComponents(table)
</script>

<template>
  <div class="example-surface">
    <div class="example-surface__bar">
      <strong>시간대별 상담</strong>
    </div>
    <Table.Provider>
      <Table.Root aria-label="시간대별 상담" data-opus-tabular-striped :data-opus-tabular-density="compact ? 'compact' : undefined">
        <Table.Header>
          <Table.HeaderRow>
            <Table.ColumnHeader column="hour">시간</Table.ColumnHeader>
            <Table.ColumnHeader column="count" data-opus-tabular-align="end">상담 건수</Table.ColumnHeader>
          </Table.HeaderRow>
        </Table.Header>
        <Table.Body v-slot="{ row }">
          <Table.Cell column="hour" data-opus-tabular-primary>{{ row.cells.hour }}</Table.Cell>
          <Table.Cell column="count" data-opus-tabular-numeric data-opus-tabular-align="end">{{ row.cells.count }}건</Table.Cell>
        </Table.Body>
      </Table.Root>
    </Table.Provider>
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
