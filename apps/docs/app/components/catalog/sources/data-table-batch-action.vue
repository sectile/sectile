<script setup lang="ts">
import { computed, watch } from 'vue'
import { Archive } from '@lucide/vue'
import { createDataTableComponents, useActionBinding, useDataTable, type TabularSourceResult } from '@sectile/opus'

type Row = Extract<TabularSourceResult['rows'][number], { readonly kind: 'leaf' }>

const { rows: books } = defineProps<{ rows: readonly Row[] }>()

const removedIDs = defineModel<readonly string[]>('removedIDs', { default: () => [] })
const selectedCount = defineModel<number>('selectedCount', { default: 0 })

// The rows the table is given leave out the books already moved to the stacks.
const rows = computed(() => books
  .filter(row => !removedIDs.value.includes(row.id))
  .map(row => ({ ...row, cells: { select: null, ...row.cells } as Row['cells'] })))

const table = useDataTable({
  source: request => ({
    ...request, rows: rows.value, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: rows.value.length },
    visibleRowCount: { kind: 'known', value: rows.value.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'select' }, { id: 'title' }, { id: 'branch' }], headers: [] },
    removedRowIDs: removedIDs.value,
  }),
})

watch(rows, () => table.reload())

const DataTable = createDataTableComponents(table)

const selected = computed(() => {
  const selection = table.snapshot.value.state.rowSelection
  return rows.value.filter(row => selection.kind === 'all-matching'
    ? !selection.excludedRowIDs.includes(row.id)
    : selection.rowIDs.includes(row.id))
})

watch(() => selected.value.length, count => { selectedCount.value = count })

// With no book selected the button is unavailable but stays in the Tab order, so archiving the last selected book keeps focus on it.
const archive = useActionBinding({
  pending: () => false,
  canInvoke: () => selected.value.length > 0,
  invoke() {
    removedIDs.value = [...removedIDs.value, ...selected.value.map(row => row.id)]
    table.dispatch({ type: 'set-row-selection', selection: { kind: 'explicit-rows', rowIDs: [] } })
  },
})
</script>

<template>
  <div class="batch-bar">
    <UIButton :icon="Archive" size="sm" :action="archive">선택 도서 서고로 이관</UIButton>
  </div>
  <div data-opus-tabular-scroll tabindex="0" role="region" aria-label="서고로 이관할 도서 스크롤 영역">
    <DataTable.Provider>
      <DataTable.Root aria-label="서고로 이관할 도서">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="select">
              <DataTable.BulkSelectionControl :target="{ kind: 'all-matching' }" aria-label="도서 모두 선택" />
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="branch">소장 도서관</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body v-slot="{ row }">
          <DataTable.Cell column="select">
            <DataTable.SelectionControl name="books" :value="row.id" :aria-label="`${row.cells.title} 선택`" />
          </DataTable.Cell>
          <DataTable.Cell column="title" data-opus-tabular-primary>{{ row.cells.title }}</DataTable.Cell>
          <DataTable.Cell column="branch">{{ row.cells.branch }}</DataTable.Cell>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
  </div>
</template>

<style scoped>
.batch-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-sm);
  padding-block-end: var(--opus-space-sm);
}
</style>
