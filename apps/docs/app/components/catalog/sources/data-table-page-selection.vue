<script lang="ts">
export interface SelectionReport {
  readonly allMatching: boolean
  readonly count: number
}
</script>

<script setup lang="ts">
import { createDataTableComponents, useDataTable, type TabularSourceResult } from '@sectile/opus'

type Row = Extract<TabularSourceResult['rows'][number], { readonly kind: 'leaf' }>

const { rows: books } = defineProps<{ rows: readonly Row[] }>()

const report = defineModel<SelectionReport>('report', { default: () => ({ allMatching: false, count: 0 }) })

const pageSize = 5
const total = books.length
const pageAccess = (page: number) => ({ kind: 'page' as const, page, itemsPerPage: pageSize, visibleRowCount: null, pagination: null })

const table = useDataTable({
  defaultAccessState: pageAccess(1),
  onRowSelectionChange(selection) {
    report.value = selection.kind === 'all-matching'
      ? { allMatching: true, count: total - selection.excludedRowIDs.length }
      : { allMatching: false, count: selection.rowIDs.length }
  },
  source: (request) => {
    const first = request.access.kind === 'page' ? (request.access.page - 1) * request.access.itemsPerPage : 0
    return {
      ...request,
      rows: books.slice(first, first + pageSize).map(row => ({ ...row, cells: { selected: null, ...row.cells } as Row['cells'] })),
      viewRevision: request.requestID,
      matchingLeafCount: { kind: 'known', value: total },
      visibleRowCount: { kind: 'known', value: total },
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'selected' }, { id: 'title' }, { id: 'branch' }], headers: [] },
      removedRowIDs: [],
    }
  },
})
const DataTable = createDataTableComponents(table)

function goToPage(page: number) {
  table.dispatch({ type: 'set-access', accessState: pageAccess(page) })
}
</script>

<template>
  <DataTable.Provider v-slot="{ accessState }">
    <div data-opus-tabular-scroll tabindex="0" role="region" aria-label="도서 스크롤 영역">
      <DataTable.Root aria-label="도서">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="selected">
              <span class="bulk-controls">
                <DataTable.BulkSelectionControl :target="{ kind: 'visible-rows' }" aria-label="이 페이지의 도서 모두 선택" />
                <DataTable.BulkSelectionControl :target="{ kind: 'all-matching' }" aria-label="일치하는 모든 도서 선택" />
              </span>
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="branch">소장 도서관</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body v-slot="{ row }">
          <DataTable.Cell column="selected">
            <DataTable.SelectionControl name="book" :value="row.id" :aria-label="`${row.cells.title} 선택`" />
          </DataTable.Cell>
          <DataTable.Cell column="title">{{ row.cells.title }}</DataTable.Cell>
          <DataTable.Cell column="branch">{{ row.cells.branch }}</DataTable.Cell>
        </DataTable.Body>
      </DataTable.Root>
    </div>
    <UIPagination v-if="accessState.kind === 'page'" class="page-controls" :model-value="accessState.page" :total :items-per-page="pageSize"
      label="도서 페이지" @update:model-value="goToPage" />
  </DataTable.Provider>
</template>

<style scoped>
.bulk-controls {
  display: inline-flex;
  align-items: center;
  gap: var(--opus-space-sm);
}

.page-controls {
  justify-content: end;
  margin-block-start: var(--opus-space-sm);
}
</style>
