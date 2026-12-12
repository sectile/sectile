<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { createDataTableComponents, useDataTable, useDataTableContext } from '@sectile/opus'
import { defineComponent, h } from 'vue'

const books = [
  ['새벽의 도서관', '중앙도서관'], ['골목길 지도 읽기', '동백분관'], ['바다를 건너는 새', '물빛분관'],
  ['느리게 걷는 계절', '한빛분관'], ['조선 시장 상인의 장부', '솔숲어린이도서관'], ['데이터로 보는 우리 동네', '새말분관'],
  ['달빛 아래의 수학', '중앙도서관'], ['처음 배우는 제빵', '동백분관'], ['지도에 없는 마을', '한빛분관'],
  ['숲속 도서관의 하루', '솔숲어린이도서관'],
] as const
const total = books.length
const pageSize = 4
const lastPage = Math.ceil(total / pageSize)
const pageAccess = (page: number) => ({ kind: 'page' as const, page, itemsPerPage: pageSize, visibleRowCount: null, pagination: null })

const table = useDataTable({
  defaultAccessState: pageAccess(1),
  source: (request) => {
    const first = request.access.kind === 'page' ? (request.access.page - 1) * request.access.itemsPerPage : request.access.kind === 'window' ? request.access.start : 0
    const rows = books.slice(first, first + pageSize).map(([title, branch], offset) => (
      { kind: 'leaf' as const, id: String(first + offset + 1), cells: { selected: null, title, branch } }
    ))
    return {
      ...request, rows, viewRevision: request.requestID,
      matchingLeafCount: { kind: 'known', value: total },
      visibleRowCount: { kind: 'known', value: total },
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'selected' }, { id: 'title' }, { id: 'branch' }], headers: [] },
      removedRowIDs: [],
    }
  },
})
const DataTable = createDataTableComponents(table)

function goToPage(page: number) {
  table.dispatch({ type: 'set-access', accessState: pageAccess(page) })
}

const BookSummary = defineComponent({
  setup() {
    const { rowSelection } = useDataTableContext()
    return () => {
      const value = rowSelection.value
      const text = value.kind === 'all-matching'
        ? `일치하는 ${total - value.excludedRowIDs.length}권을 모두 선택했습니다.`
        : `${value.rowIDs.length}권을 선택했습니다. 다른 페이지에서 고른 도서도 유지됩니다.`
      return h('p', { 'aria-live': 'polite' }, text)
    }
  },
})
</script>

<template>
  <div>
    <DataTable.Provider v-slot="{ accessState }">
      <DataTable.Root>
        <DataTable.Caption>도서</DataTable.Caption>
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="selected">
              <span class="bulk-controls">
                <DataTable.BulkSelectionControl :target="{ kind: 'visible-rows' }" aria-label="이 페이지의 도서 모두 선택" />
                <DataTable.BulkSelectionControl :target="{ kind: 'all-matching' }" aria-label="일치하는 모든 도서 선택" />
              </span>
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="branch">소장 도서관</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body v-slot="{ row }">
          <DataTable.Cell column="selected">
            <DataTable.SelectionControl name="book" :value="row.id" :aria-label="`${row.cells.title} 선택`" />
          </DataTable.Cell>
          <DataTable.Cell column="title">{{ row.cells.title }}</DataTable.Cell>
          <DataTable.Cell column="branch">{{ row.cells.branch }}</DataTable.Cell>
        </DataTable.Body>
      </DataTable.Root>
      <nav class="page-controls" aria-label="도서 페이지">
        <UIButton size="sm" variant="outline" :icon="ChevronLeft" label="이전 페이지" :disabled="accessState.kind !== 'page' || accessState.page <= 1"
          @click="accessState.kind === 'page' && goToPage(accessState.page - 1)" />
        <UIButton size="sm" variant="outline" :icon="ChevronRight" label="다음 페이지" :disabled="accessState.kind !== 'page' || accessState.page >= lastPage"
          @click="accessState.kind === 'page' && goToPage(accessState.page + 1)" />
      </nav>
      <BookSummary />
    </DataTable.Provider>
  </div>
</template>

<style scoped>
.bulk-controls {
  display: inline-flex;
  align-items: center;
  gap: var(--opus-space-sm);
}

.page-controls {
  display: flex;
  justify-content: end;
  gap: var(--opus-space-sm);
  margin-block-start: var(--opus-space-sm);
}
</style>
