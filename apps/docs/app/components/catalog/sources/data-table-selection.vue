<script setup lang="ts">
import { createDataTableComponents, useDataTable, type TabularSourceResult } from '@sectile/opus'

type Row = Extract<TabularSourceResult['rows'][number], { readonly kind: 'leaf' }>

const { rows } = defineProps<{ rows: readonly Row[] }>()

const selectedCount = defineModel<number>('selectedCount', { default: 0 })

const table = useDataTable({
  onRowSelectionChange(selection) {
    selectedCount.value = selection.kind === 'all-matching'
      ? rows.length - selection.excludedRowIDs.length
      : selection.rowIDs.length
  },
  source: (request) => ({
    ...request,
    rows: rows.map(row => ({ ...row, cells: { selected: null, ...row.cells } as Row['cells'] })),
    viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: rows.length },
    visibleRowCount: { kind: 'known', value: rows.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'selected' }, { id: 'title' }, { id: 'author' }, { id: 'category' }], headers: [] },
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
            <DataTable.ColumnHeader column="selected">선택</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="author">저자</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="category">분류</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body v-slot="{ row }">
          <DataTable.Cell column="selected">
            <DataTable.SelectionControl name="book" :value="row.id" :aria-label="`${row.cells.title} 선택`" />
          </DataTable.Cell>
          <DataTable.Cell column="title">{{ row.cells.title }}</DataTable.Cell>
          <DataTable.Cell column="author">{{ row.cells.author }}</DataTable.Cell>
          <DataTable.Cell column="category">{{ row.cells.category }}</DataTable.Cell>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
  </div>
</template>
