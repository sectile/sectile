<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'

type Lines = 'rows' | 'columns' | 'grid' | 'none'

// The root's attributes carry the presentation: they restyle the same rows without a new request.
const { compact = false, lines = 'rows', framed = true, striped = true } = defineProps<{
  compact?: boolean
  lines?: Lines
  framed?: boolean
  striped?: boolean
}>()

const rows = [412, 538, 764, 691, 902, 655].map((count, index) => ({
  id: String(index), kind: 'leaf' as const, cells: { hour: `${9 + index * 2}:00`, loans: count },
}))

const table = useDataTable({
  source: request => ({
    ...request, rows, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: rows.length },
    visibleRowCount: { kind: 'known', value: rows.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'hour' }, { id: 'loans' }], headers: [] },
    removedRowIDs: [],
  }),
})

const DataTable = createDataTableComponents(table)
</script>

<template>
  <div class="example-surface">
    <div class="example-surface__bar">
      <strong>시간대별 대출 권수</strong>
    </div>
    <DataTable.Provider>
      <DataTable.Root aria-label="시간대별 대출 권수" :data-opus-tabular-striped="striped ? '' : undefined"
        :data-opus-tabular-density="compact ? 'compact' : undefined"
        :data-opus-tabular-lines="lines === 'rows' ? undefined : lines"
        :data-opus-tabular-framed="framed ? undefined : 'false'">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="hour">시간</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="loans" data-opus-tabular-align="end">대출 권수</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body v-slot="{ row }">
          <DataTable.Cell column="hour" data-opus-tabular-primary>{{ row.cells.hour }}</DataTable.Cell>
          <DataTable.Cell column="loans" data-opus-tabular-numeric data-opus-tabular-align="end">{{ row.cells.loans }}권</DataTable.Cell>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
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
