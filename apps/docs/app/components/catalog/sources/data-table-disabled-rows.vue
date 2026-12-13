<script setup lang="ts">
import { createDataTableComponents, useDataTable, type TabularSourceResult } from '@sectile/opus'

type Row = Extract<TabularSourceResult['rows'][number], { readonly kind: 'leaf' }>

const { rows } = defineProps<{ rows: readonly Row[] }>()

const selectedCount = defineModel<number>('selectedCount', { default: 0 })

// A book that is on loan, reserved or being shelved cannot be picked for a hold. Range selection and
// select all skip these rows too.
const isAvailable = (rowID: string) => rows.find(row => row.id === rowID)?.cells.status === '대출 가능'

const table = useDataTable({
  isRowSelectable: isAvailable,
  // The bulk control targets the visible rows only, so the selection is always the explicit rows.
  onRowSelectionChange(selection) {
    selectedCount.value = selection.kind === 'explicit-rows' ? selection.rowIDs.length : 0
  },
  source: (request) => ({
    ...request,
    rows: rows.map(row => ({ ...row, cells: { selected: null, ...row.cells } as Row['cells'] })),
    viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: rows.length },
    visibleRowCount: { kind: 'known', value: rows.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'selected' }, { id: 'title' }, { id: 'status' }], headers: [] },
    removedRowIDs: [],
  }),
})
const DataTable = createDataTableComponents(table)
</script>

<template>
  <div data-opus-tabular-scroll tabindex="0" role="region" aria-label="도서 스크롤 영역">
    <DataTable.Provider>
      <DataTable.Root aria-label="대출 예약할 도서">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="selected">
              <DataTable.BulkSelectionControl :target="{ kind: 'visible-rows' }" aria-label="예약할 수 있는 도서 모두 선택" />
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="status">대출 상태</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body manual v-slot="{ rows: current }">
          <DataTable.Row v-for="row in current" :key="row.id" :row-i-d="row.id" :disabled="!isAvailable(row.id)">
            <DataTable.Cell :row-i-d="row.id" column="selected">
              <DataTable.SelectionControl :row-i-d="row.id" name="book" :value="row.id" :aria-label="`${row.cells.title} 선택`" />
            </DataTable.Cell>
            <DataTable.Cell :row-i-d="row.id" column="title">{{ row.cells.title }}</DataTable.Cell>
            <DataTable.Cell :row-i-d="row.id" column="status">{{ row.cells.status }}</DataTable.Cell>
          </DataTable.Row>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
  </div>
</template>
