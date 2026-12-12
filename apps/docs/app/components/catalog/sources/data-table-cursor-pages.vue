<script lang="ts">
const records = 47

export const pageSize = 6

const token = (page: number) => `p${page}`

export const loadedPage = (page: number | undefined) => (page === undefined ? '불러오는 중' : `${page}페이지`)
</script>

<script setup lang="ts">
import { defineComponent, watch } from 'vue'
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { createDataTableComponents, useDataTable } from '@sectile/opus'

const page = defineModel<number>('page')

const pageAccess = (next: number) => ({
  kind: 'page' as const, page: next, itemsPerPage: pageSize, visibleRowCount: null, pagination: null,
})

// The source knows neither the page count nor the total. It answers each page with the cursors of its
// neighbors, and Tabular asks for a page only with a cursor it was given.
const table = useDataTable({
  defaultAccessState: pageAccess(1),
  source: (request) => {
    const requested = request.access.kind === 'page' ? request.access : { page: 1, itemsPerPage: pageSize, cursor: null }
    const first = (requested.page - 1) * requested.itemsPerPage
    const rows = Array.from({ length: Math.max(0, Math.min(requested.itemsPerPage, records - first)) }, (_, offset) => {
      const id = first + offset + 1
      return {
        kind: 'leaf' as const, id: String(id),
        cells: { code: `LOG-${String(id).padStart(4, '0')}`, channel: ['웹', '앱', '제휴'][id % 3]! },
      }
    })
    const hasNextPage = first + rows.length < records
    return {
      ...request, rows, viewRevision: request.requestID,
      matchingLeafCount: { kind: 'unknown' },
      visibleRowCount: { kind: 'unknown' },
      pageInfo: {
        hasNextPage,
        ...(hasNextPage ? { nextCursor: token(requested.page + 1) } : {}),
        ...(requested.page > 1 ? { previousCursor: token(requested.page - 1) } : {}),
      },
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'code' }, { id: 'channel' }], headers: [] },
      removedRowIDs: [],
    }
  },
})

const pagination = table.pagination

const Table = createDataTableComponents(table)

const goTo = (next: number) => { table.dispatch({ type: 'set-access', accessState: pageAccess(next) }) }

const ReportPage = defineComponent(
  (props: { currentPage?: number }) => {
    watch(() => props.currentPage, current => { page.value = current }, { immediate: true })
    return () => null
  },
  { props: ['currentPage'] },
)
</script>

<template>
  <Table.Provider v-slot="{ accessState }">
    <Table.Root aria-label="처리 기록">
      <Table.Header>
        <Table.HeaderRow>
          <Table.ColumnHeader column="code">기록 번호</Table.ColumnHeader>
          <Table.ColumnHeader column="channel">채널</Table.ColumnHeader>
        </Table.HeaderRow>
      </Table.Header>
      <Table.Body v-slot="{ row }">
        <Table.Cell column="code" data-opus-tabular-numeric>{{ row.cells.code }}</Table.Cell>
        <Table.Cell column="channel">{{ row.cells.channel }}</Table.Cell>
      </Table.Body>
    </Table.Root>
    <nav class="page-controls" aria-label="처리 기록 페이지">
      <UIButton size="sm" variant="outline" :icon="ChevronLeft" label="이전 페이지" :disabled="!pagination?.hasPrevious"
        @click="pagination && goTo(pagination.page - 1)" />
      <UIButton size="sm" variant="outline" :icon="ChevronRight" label="다음 페이지" :disabled="!pagination?.hasNext"
        @click="pagination && goTo(pagination.page + 1)" />
    </nav>
    <ReportPage :current-page="accessState.kind === 'page' ? accessState.page : undefined" />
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
