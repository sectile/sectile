<script lang="ts">
export interface ExportReport {
  readonly scope: 'view' | 'selection' | 'all-matching'
  readonly rowCount: number
  /** The file the browser received, or undefined when the export failed. */
  readonly fileName?: string
}

export const scopeLabels = { 'view': '지금 보이는 행', 'selection': '선택한 행', 'all-matching': '조건에 맞는 모든 행' } as const
</script>

<script setup lang="ts">
import { computed } from 'vue'
import { createDataTableComponents, exportDataTable, useDataTable } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

// `source` answers pages, windows and the rows an export asks for by identity.
const { source, initialView } = defineProps<{
  source: Options['source']
  initialView: Options['initialView']
}>()

const report = defineModel<ExportReport>('report')

const table = useDataTable({
  source,
  initialView,
  defaultAccessState: { kind: 'page', page: 1, itemsPerPage: 6, visibleRowCount: null, pagination: null },
})
const DataTable = createDataTableComponents(table)

// The menu offers the selection only while a row is selected.
const selectionEmpty = computed(() => {
  const selection = table.snapshot.value.state.rowSelection
  return selection.kind === 'explicit-rows' && selection.rowIDs.length === 0
})
</script>

<template>
  <div class="export">
    <div class="export__bar">
      <UITabularExportMenu
        file-name="소장도서"
        :exporter="(adapter, options) => exportDataTable(table, adapter, options)"
        :selection-empty="selectionEmpty"
        status="hidden"
        @done="report = $event"
        @error="report = { scope: $event.scope, rowCount: 0 }"
      />
    </div>
    <div class="catalog" data-opus-tabular-scroll role="region" aria-label="내보낼 도서 스크롤 영역" tabindex="0">
      <DataTable.Provider>
        <DataTable.Root aria-label="내보낼 도서">
          <DataTable.Header>
            <DataTable.HeaderRow>
              <DataTable.ColumnHeader column="title">
                <span class="heading">
                  <DataTable.BulkSelectionControl :target="{ kind: 'visible-rows' }" aria-label="이 페이지의 도서 모두 선택" />
                  도서명
                </span>
              </DataTable.ColumnHeader>
              <DataTable.ColumnHeader column="author">저자</DataTable.ColumnHeader>
              <DataTable.ColumnHeader column="category">분류</DataTable.ColumnHeader>
              <DataTable.ColumnHeader column="publishedYear" data-opus-tabular-align="end">출판연도</DataTable.ColumnHeader>
            </DataTable.HeaderRow>
          </DataTable.Header>
          <DataTable.Body v-slot="{ row }">
            <DataTable.Cell column="title">
              <span class="heading">
                <DataTable.SelectionControl name="book" :value="row.id" :aria-label="`${row.cells.title} 선택`" />
                {{ row.cells.title }}
              </span>
            </DataTable.Cell>
            <DataTable.Cell column="author">{{ row.cells.author }}</DataTable.Cell>
            <DataTable.Cell column="category">{{ row.cells.category }}</DataTable.Cell>
            <DataTable.Cell column="publishedYear" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.publishedYear }}</DataTable.Cell>
          </DataTable.Body>
        </DataTable.Root>
      </DataTable.Provider>
    </div>
  </div>
</template>

<style scoped>
.export {
  display: grid;
  gap: var(--opus-space-sm);
}

.export__bar {
  display: flex;
  justify-content: end;
}

.heading {
  display: inline-flex;
  align-items: center;
  gap: var(--opus-space-sm);
  min-inline-size: 0;
}
</style>
