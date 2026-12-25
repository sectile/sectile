<script lang="ts">
export interface PageReport {
  readonly page: number
  readonly pageCount: number
  /** Whether the last of these pages ends the list, or a further one may follow. */
  readonly ended: boolean
}

export const number = new Intl.NumberFormat('ko-KR')
</script>

<script setup lang="ts">
import { computed, watch } from 'vue'
import { createDataTableComponents, useDataTable } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

// `source` answers the page it is asked for, and says how many books match or which cursor leads to the next page.
const { source } = defineProps<{ source: Options['source'] }>()

const report = defineModel<PageReport>('report')

const table = useDataTable({
  source,
  defaultAccessState: { kind: 'page', page: 1, itemsPerPage: 6, visibleRowCount: null, pagination: null },
})

const DataTable = createDataTableComponents(table)

// The pages that are known so far. The table keeps them while a page loads, and keeps the cursors that lead to them.
const pages = table.pagination

const loading = computed(() => table.requestState.value.pendingRequest !== null)

watch(pages, current => { report.value = current ?? undefined }, { immediate: true })

// The application shows the table's load status next to the page report.
const status = defineModel<typeof table.status.value>('status', { default: 'not-loaded' })

watch(table.status, value => { status.value = value }, { immediate: true })
</script>

<template>
  <DataTable.Provider>
    <DataTable.Root aria-label="소장 도서">
      <DataTable.Header>
        <DataTable.HeaderRow>
          <DataTable.ColumnHeader column="callNumber">청구기호</DataTable.ColumnHeader>
          <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
          <DataTable.ColumnHeader column="loanCount" data-opus-tabular-align="end">누적 대출</DataTable.ColumnHeader>
        </DataTable.HeaderRow>
      </DataTable.Header>
      <DataTable.Body v-slot="{ row }">
        <DataTable.Cell column="callNumber" data-opus-tabular-numeric>{{ row.cells.callNumber }}</DataTable.Cell>
        <DataTable.Cell column="title">{{ row.cells.title }}</DataTable.Cell>
        <DataTable.Cell column="loanCount" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ number.format(Number(row.cells.loanCount)) }}회</DataTable.Cell>
      </DataTable.Body>
    </DataTable.Root>
    <UIPagination
      v-if="pages"
      class="page-controls"
      :total="null"
      :first-page="pages.firstPage"
      :page-count="pages.pageCount"
      :ended="pages.ended"
      :model-value="pages.page"
      :loading
      label="소장 도서 페이지"
      @update:model-value="page => table.dispatch({ type: 'set-page', page })"
    />
  </DataTable.Provider>
</template>

<style scoped>
.page-controls {
  justify-content: end;
  margin-block-start: var(--opus-space-sm);
}
</style>
