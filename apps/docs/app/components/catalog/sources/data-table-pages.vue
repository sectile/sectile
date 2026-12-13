<script lang="ts">
export interface PageReport {
  readonly page: number
  readonly pageCount: number | null
  readonly total: number | null
}

export const number = new Intl.NumberFormat('ko-KR')
</script>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { createDataTableComponents, useDataTable } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

// `source` answers the page it is asked for and reports how many books match.
const { source } = defineProps<{ source: Options['source'] }>()

const report = defineModel<PageReport>('report')

const pageSize = 6

const pageAccess = (page: number) => ({
  kind: 'page' as const, page, itemsPerPage: pageSize, visibleRowCount: null, pagination: null,
})

const table = useDataTable({ source, defaultAccessState: pageAccess(1) })

const pagination = table.pagination

const DataTable = createDataTableComponents(table)

const goTo = (page: number) => { table.dispatch({ type: 'set-access', accessState: pageAccess(page) }) }

// The application shows the table's load status next to the page report.
const status = defineModel<typeof table.status.value>('status', { default: 'not-loaded' })

watch(table.status, value => { status.value = value }, { immediate: true })

// While a page loads or fails the table reports no total; the last one the source gave keeps the page controls usable.
const lastTotal = ref<number | null>(null)
const knownTotal = computed(() => pagination.value?.total ?? lastTotal.value)

watch(pagination, current => {
  if (current?.total != null) lastTotal.value = current.total
  const total = current?.total ?? lastTotal.value
  report.value = current
    ? { page: current.page, pageCount: current.pageCount ?? (total === null ? null : Math.ceil(total / pageSize)), total }
    : undefined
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
    <UIPagination v-if="pagination && knownTotal" class="page-controls" :model-value="pagination.page" :total="knownTotal" :items-per-page="pageSize"
      label="소장 도서 페이지" @update:model-value="goTo" />
  </DataTable.Provider>
</template>

<style scoped>
.page-controls {
  justify-content: end;
  margin-block-start: var(--opus-space-sm);
}
</style>
