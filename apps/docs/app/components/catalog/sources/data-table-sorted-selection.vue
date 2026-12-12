<script lang="ts">
export interface SelectionReport {
  readonly allMatching: boolean
  readonly count: number
  readonly sorted: boolean
}
</script>

<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

// `source` answers each page in the order the query asks for, and reports how many titles match.
const { source, initialView, total } = defineProps<{
  source: Options['source']
  initialView: Options['initialView']
  total: number
}>()

const report = defineModel<SelectionReport>('report', { default: () => ({ allMatching: false, count: 0, sorted: false }) })

let sorted = false

const table = useDataTable({
  source,
  initialView,
  defaultAccessState: { kind: 'page', page: 1, itemsPerPage: 6, visibleRowCount: null, pagination: null },
  // `all-matching` names every title the query matches except the ones excluded by hand, so it stays valid when the order changes.
  onRowSelectionChange(selection) {
    report.value = {
      sorted,
      allMatching: selection.kind === 'all-matching',
      count: selection.kind === 'all-matching' ? total - selection.excludedRowIDs.length : selection.rowIDs.length,
    }
  },
  onQueryChange(query) {
    sorted = query.sort.length > 0
    report.value = { ...report.value, sorted }
  },
})
const DataTable = createDataTableComponents(table)
</script>

<template>
  <div class="catalog" data-opus-tabular-scroll role="region" aria-label="선택하고 정렬할 도서 스크롤 영역" tabindex="0">
    <DataTable.Provider>
      <DataTable.Root aria-label="소장 도서">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="title">
              <span class="heading">
                <DataTable.BulkSelectionControl :target="{ kind: 'all-matching' }" aria-label="일치하는 모든 도서 선택" />
                도서명
              </span>
              <DataTable.SortTrigger column="title" aria-label="도서명 정렬" />
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="author">저자</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="publishedYear" data-opus-tabular-align="end">
              출판연도
              <DataTable.SortTrigger column="publishedYear" aria-label="출판연도 정렬" />
            </DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body v-slot="{ row }">
          <DataTable.Cell column="title" data-opus-tabular-primary>
            <span class="heading">
              <DataTable.SelectionControl name="book" :value="row.id" :aria-label="`${row.cells.title} 선택`" />
              {{ row.cells.title }}
            </span>
          </DataTable.Cell>
          <DataTable.Cell column="author">{{ row.cells.author }}</DataTable.Cell>
          <DataTable.Cell column="publishedYear" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.publishedYear }}</DataTable.Cell>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
  </div>
</template>

<style scoped>
.heading {
  display: inline-flex;
  align-items: center;
  gap: var(--opus-space-sm);
  min-inline-size: 0;
}
</style>
