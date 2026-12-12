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

const Table = createDataTableComponents(table)

const goTo = (page: number) => { table.dispatch({ type: 'set-access', accessState: pageAccess(page) }) }

watch(pagination, current => {
  report.value = current ? { page: current.page, pageCount: current.pageCount, total: current.total } : undefined
}, { immediate: true })
</script>

<template>
  <Table.Provider>
    <Table.Root aria-label="소장 도서">
      <Table.Header>
        <Table.HeaderRow>
          <Table.ColumnHeader column="callNumber">청구기호</Table.ColumnHeader>
          <Table.ColumnHeader column="title">도서명</Table.ColumnHeader>
          <Table.ColumnHeader column="loanCount" data-opus-tabular-align="end">누적 대출</Table.ColumnHeader>
        </Table.HeaderRow>
      </Table.Header>
      <Table.Body v-slot="{ row }">
        <Table.Cell column="callNumber" data-opus-tabular-numeric>{{ row.cells.callNumber }}</Table.Cell>
        <Table.Cell column="title">{{ row.cells.title }}</Table.Cell>
        <Table.Cell column="loanCount" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ number.format(Number(row.cells.loanCount)) }}회</Table.Cell>
      </Table.Body>
    </Table.Root>
    <nav class="page-controls" aria-label="소장 도서 페이지">
      <UIButton size="sm" variant="outline" :icon="ChevronLeft" label="이전 페이지" :disabled="!pagination?.hasPrevious"
        @click="pagination && goTo(pagination.page - 1)" />
      <UIButton size="sm" variant="outline" :icon="ChevronRight" label="다음 페이지" :disabled="!pagination?.hasNext"
        @click="pagination && goTo(pagination.page + 1)" />
    </nav>
  </Table.Provider>
</template>

<style scoped>
.page-controls {
  display: flex;
  justify-content: end;
  gap: var(--opus-space-sm);
  margin-block-start: var(--opus-space-sm);
}
</style>
