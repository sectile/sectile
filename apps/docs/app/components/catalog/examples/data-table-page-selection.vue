<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { createDataTableComponents, useDataTable, useDataTableContext } from '@sectile/opus'
import { defineComponent, h } from 'vue'

const total = 10
const pageSize = 4
const lastPage = Math.ceil(total / pageSize)
const pageAccess = (page: number) => ({ kind: 'page' as const, page, itemsPerPage: pageSize, visibleRowCount: null, pagination: null })

const table = useDataTable({
  defaultAccessState: pageAccess(1),
  source: (request) => {
    const first = request.access.kind === 'page' ? (request.access.page - 1) * request.access.itemsPerPage : request.access.kind === 'window' ? request.access.start : 0
    const rows = Array.from({ length: Math.max(0, Math.min(pageSize, total - first)) }, (_, offset) => {
      const id = first + offset + 1
      return { kind: 'leaf' as const, id: String(id), cells: { selected: null, name: `주문 ${String(id).padStart(3, '0')}`, channel: ['웹', '앱', '제휴'][id % 3]! } }
    })
    return {
      ...request, rows, viewRevision: request.requestID,
      matchingLeafCount: { kind: 'known', value: total },
      visibleRowCount: { kind: 'known', value: total },
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'selected' }, { id: 'name' }, { id: 'channel' }], headers: [] },
      removedRowIDs: [],
    }
  },
})
const DataTable = createDataTableComponents(table)

function goToPage(page: number) {
  table.dispatch({ type: 'set-access', accessState: pageAccess(page) })
}

const OrderSummary = defineComponent({
  setup() {
    const { rowSelection } = useDataTableContext()
    return () => {
      const value = rowSelection.value
      const text = value.kind === 'all-matching'
        ? `일치하는 ${total - value.excludedRowIDs.length}건을 모두 선택했습니다.`
        : `${value.rowIDs.length}건을 선택했습니다. 다른 페이지에서 고른 행도 유지됩니다.`
      return h('p', { 'aria-live': 'polite' }, text)
    }
  },
})
</script>

<template>
  <div>
    <DataTable.Provider v-slot="{ accessState }">
      <DataTable.Root>
        <DataTable.Caption>주문</DataTable.Caption>
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="selected">
              <span class="bulk-controls">
                <DataTable.BulkSelectionControl :target="{ kind: 'visible-rows' }" aria-label="이 페이지의 행 모두 선택" />
                <DataTable.BulkSelectionControl :target="{ kind: 'all-matching' }" aria-label="일치하는 모든 행 선택" />
              </span>
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="name">주문</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="channel">채널</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body v-slot="{ row }">
          <DataTable.Cell column="selected">
            <DataTable.SelectionControl name="order" :value="row.id" :aria-label="`${row.cells.name} 선택`" />
          </DataTable.Cell>
          <DataTable.Cell column="name">{{ row.cells.name }}</DataTable.Cell>
          <DataTable.Cell column="channel">{{ row.cells.channel }}</DataTable.Cell>
        </DataTable.Body>
      </DataTable.Root>
      <nav class="page-controls" aria-label="주문 페이지">
        <UIButton size="sm" variant="outline" :icon="ChevronLeft" label="이전 페이지" :disabled="accessState.kind !== 'page' || accessState.page <= 1"
          @click="accessState.kind === 'page' && goToPage(accessState.page - 1)" />
        <UIButton size="sm" variant="outline" :icon="ChevronRight" label="다음 페이지" :disabled="accessState.kind !== 'page' || accessState.page >= lastPage"
          @click="accessState.kind === 'page' && goToPage(accessState.page + 1)" />
      </nav>
      <OrderSummary />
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
