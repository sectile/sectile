<script lang="ts">
export interface SelectionReport {
  readonly allMatching: boolean
  readonly count: number
}
</script>

<script setup lang="ts">
import { createDataTableComponents, useDataTable, type TabularSourceResult } from '@sectile/opus'

type Row = Extract<TabularSourceResult['rows'][number], { readonly kind: 'leaf' }>

const { rows } = defineProps<{ rows: readonly Row[] }>()

const report = defineModel<SelectionReport>('report', { default: () => ({ allMatching: false, count: 0 }) })

const table = useDataTable({
  // `all-matching` names every row the query matches except the ones excluded by hand.
  onRowSelectionChange(selection) {
    report.value = selection.kind === 'all-matching'
      ? { allMatching: true, count: rows.length - selection.excludedRowIDs.length }
      : { allMatching: false, count: selection.rowIDs.length }
  },
  source: request => ({
    ...request,
    rows: rows.map(row => ({ ...row, cells: { selection: null, ...row.cells } as Row['cells'] })),
    viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: rows.length },
    visibleRowCount: { kind: 'known', value: rows.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'selection' }, { id: 'title' }, { id: 'author' }, { id: 'branch' }], headers: [] },
    removedRowIDs: [],
  }),
})
const DataTable = createDataTableComponents(table)
</script>

<template>
  <div data-opus-tabular-scroll tabindex="0" role="region" aria-label="신착 도서 스크롤 영역">
    <DataTable.Provider>
      <DataTable.Root aria-label="신착 도서">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="selection">
              <DataTable.BulkSelectionControl :target="{ kind: 'all-matching' }" aria-label="현재 범위의 도서 모두 선택" />
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="author">저자</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="branch">소장 도서관</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body v-slot="{ row }">
          <DataTable.Cell column="selection">
            <DataTable.SelectionControl name="row" :value="row.id" :aria-label="`${row.cells.title} 선택`" />
          </DataTable.Cell>
          <DataTable.Cell column="title">{{ row.cells.title }}</DataTable.Cell>
          <DataTable.Cell column="author">{{ row.cells.author }}</DataTable.Cell>
          <DataTable.Cell column="branch">{{ row.cells.branch }}</DataTable.Cell>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
  </div>
</template>
