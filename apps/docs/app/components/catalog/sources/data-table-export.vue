<script lang="ts">
export interface ExportReport {
  readonly scope: 'view' | 'selection' | 'all-matching'
  readonly rowCount: number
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
const Table = createDataTableComponents(table)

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
        @done="report = $event"
      />
    </div>
    <div class="catalog" data-opus-tabular-scroll role="region" aria-label="내보낼 도서 스크롤 영역" tabindex="0">
      <Table.Provider>
        <Table.Root aria-label="내보낼 도서">
          <Table.Header>
            <Table.HeaderRow>
              <Table.ColumnHeader column="title">
                <span class="heading">
                  <Table.BulkSelectionControl :target="{ kind: 'visible-rows' }" aria-label="이 페이지의 도서 모두 선택" />
                  도서명
                </span>
              </Table.ColumnHeader>
              <Table.ColumnHeader column="author">저자</Table.ColumnHeader>
              <Table.ColumnHeader column="category">분류</Table.ColumnHeader>
              <Table.ColumnHeader column="publishedYear" data-opus-tabular-align="end">출판연도</Table.ColumnHeader>
            </Table.HeaderRow>
          </Table.Header>
          <Table.Body v-slot="{ row }">
            <Table.Cell column="title">
              <span class="heading">
                <Table.SelectionControl name="book" :value="row.id" :aria-label="`${row.cells.title} 선택`" />
                {{ row.cells.title }}
              </span>
            </Table.Cell>
            <Table.Cell column="author">{{ row.cells.author }}</Table.Cell>
            <Table.Cell column="category">{{ row.cells.category }}</Table.Cell>
            <Table.Cell column="publishedYear" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.publishedYear }}</Table.Cell>
          </Table.Body>
        </Table.Root>
      </Table.Provider>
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
