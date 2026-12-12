<script lang="ts">
export const pageSize = 6

export const loadedPage = (page: number | undefined) => (page === undefined ? '불러오는 중' : `${page}페이지`)
</script>

<script setup lang="ts">
import { watch } from 'vue'
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { createDataTableComponents, useDataTable } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

// The source knows neither the page count nor the total. It answers each page with the cursors of its
// neighbors, and Tabular asks for a page only with a cursor it was given.
const { source } = defineProps<{ source: Options['source'] }>()

const page = defineModel<number>('page')

const pageAccess = (next: number) => ({
  kind: 'page' as const, page: next, itemsPerPage: pageSize, visibleRowCount: null, pagination: null,
})

const table = useDataTable({ source, defaultAccessState: pageAccess(1) })

const pagination = table.pagination

const Table = createDataTableComponents(table)

const goTo = (next: number) => { table.dispatch({ type: 'set-access', accessState: pageAccess(next) }) }

watch(() => pagination.value?.page, current => { page.value = current }, { immediate: true })
</script>

<template>
  <Table.Provider>
    <Table.Root aria-label="소장 도서">
      <Table.Header>
        <Table.HeaderRow>
          <Table.ColumnHeader column="callNumber">청구기호</Table.ColumnHeader>
          <Table.ColumnHeader column="title">도서명</Table.ColumnHeader>
        </Table.HeaderRow>
      </Table.Header>
      <Table.Body v-slot="{ row }">
        <Table.Cell column="callNumber" data-opus-tabular-numeric>{{ row.cells.callNumber }}</Table.Cell>
        <Table.Cell column="title">{{ row.cells.title }}</Table.Cell>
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
