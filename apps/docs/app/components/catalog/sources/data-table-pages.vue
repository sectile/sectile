<script lang="ts">
export interface PageReport {
  readonly page: number
  readonly pageCount: number | null
  readonly total: number | null
}

export const number = new Intl.NumberFormat('ko-KR')
</script>

<script setup lang="ts">
import { watch } from 'vue'
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { createDataTableComponents, useDataTable } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

// `source` answers the page it is asked for and reports how many books match.
const { source } = defineProps<{ source: Options['source'] }>()

const report = defineModel<PageReport>('report')

const pageAccess = (page: number) => ({
  kind: 'page' as const, page, itemsPerPage: 6, visibleRowCount: null, pagination: null,
})

const table = useDataTable({ source, defaultAccessState: pageAccess(1) })

const pagination = table.pagination

const DataTable = createDataTableComponents(table)

const goTo = (page: number) => { table.dispatch({ type: 'set-access', accessState: pageAccess(page) }) }

watch(pagination, current => {
  report.value = current ? { page: current.page, pageCount: current.pageCount, total: current.total } : undefined
}, { immediate: true })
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
    <nav class="page-controls" aria-label="소장 도서 페이지">
      <UIButton size="sm" variant="outline" :icon="ChevronLeft" label="이전 페이지" :disabled="!pagination?.hasPrevious"
        @click="pagination && goTo(pagination.page - 1)" />
      <UIButton size="sm" variant="outline" :icon="ChevronRight" label="다음 페이지" :disabled="!pagination?.hasNext"
        @click="pagination && goTo(pagination.page + 1)" />
    </nav>
  </DataTable.Provider>
</template>

<style scoped>
.page-controls {
  display: flex;
  justify-content: end;
  gap: var(--opus-space-sm);
  margin-block-start: var(--opus-space-sm);
}
</style>
