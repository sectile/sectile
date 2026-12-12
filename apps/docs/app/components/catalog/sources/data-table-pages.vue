<script lang="ts">
export const total = 25_000

const pageSize = 6

export const lastPage = Math.ceil(total / pageSize)

export const number = new Intl.NumberFormat('ko-KR')
</script>

<script setup lang="ts">
import { defineComponent, watch } from 'vue'
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { createDataTableComponents, useDataTable } from '@sectile/opus'

const page = defineModel<number>('page')

const pageAccess = (page: number) => ({
  kind: 'page' as const, page, itemsPerPage: pageSize, visibleRowCount: null, pagination: null,
})

const table = useDataTable({
  defaultAccessState: pageAccess(1),
  source: (request) => {
    const first = request.access.kind === 'page' ? (request.access.page - 1) * request.access.itemsPerPage : request.access.kind === 'window' ? request.access.start : 0
    const count = request.access.kind === 'page' ? request.access.itemsPerPage : request.access.kind === 'window' ? request.access.count : request.access.rowIDs.length
    const rows = Array.from({ length: Math.min(count, total - first) }, (_, offset) => {
      const id = first + offset + 1
      return {
        kind: 'leaf' as const, id: String(id),
        cells: { code: `REQ-${String(id).padStart(5, '0')}`, channel: ['웹', '앱', '제휴'][id % 3]!, count: 20 + (id * 37) % 480 },
      }
    })
    return {
      ...request, rows, viewRevision: request.requestID,
      matchingLeafCount: { kind: 'known', value: total },
      visibleRowCount: { kind: 'known', value: total },
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'code' }, { id: 'channel' }, { id: 'count' }], headers: [] },
      removedRowIDs: [],
    }
  },
})

const Table = createDataTableComponents(table)

function goToPage(page: number) {
  table.dispatch({ type: 'set-access', accessState: pageAccess(page) })
}

const ReportPage = defineComponent(
  (props: { currentPage?: number }) => {
    watch(
      () => props.currentPage,
      currentPage => { page.value = currentPage },
      { immediate: true },
    )
    return () => null
  },
  { props: ['currentPage'] },
)
</script>

<template>
  <Table.Provider v-slot="{ accessState }">
    <template v-if="accessState.kind === 'page'">
      <Table.Root aria-label="요청 목록">
        <Table.Header>
          <Table.HeaderRow>
            <Table.ColumnHeader column="code">요청 번호</Table.ColumnHeader>
            <Table.ColumnHeader column="channel">채널</Table.ColumnHeader>
            <Table.ColumnHeader column="count" data-opus-tabular-align="end">처리 건수</Table.ColumnHeader>
          </Table.HeaderRow>
        </Table.Header>
        <Table.Body v-slot="{ row }">
          <Table.Cell column="code" data-opus-tabular-numeric>{{ row.cells.code }}</Table.Cell>
          <Table.Cell column="channel">{{ row.cells.channel }}</Table.Cell>
          <Table.Cell column="count" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ number.format(row.cells.count) }}</Table.Cell>
        </Table.Body>
      </Table.Root>
      <nav class="page-controls" aria-label="요청 목록 페이지">
        <UIButton size="sm" variant="outline" :icon="ChevronLeft" label="이전 페이지" :disabled="accessState.page <= 1"
          @click="goToPage(accessState.page - 1)" />
        <UIButton size="sm" variant="outline" :icon="ChevronRight" label="다음 페이지" :disabled="accessState.page >= lastPage"
          @click="goToPage(accessState.page + 1)" />
      </nav>
    </template>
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
