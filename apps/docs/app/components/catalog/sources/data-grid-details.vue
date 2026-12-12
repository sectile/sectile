<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

const orders = [
  { kind: 'leaf', id: 'ORD-3101', cells: { customer: '한빛상사', status: '배송 준비' } },
  { kind: 'leaf', id: 'ORD-3102', cells: { customer: '새봄식품', status: '결제 대기' } },
  { kind: 'leaf', id: 'ORD-3103', cells: { customer: '대성기획', status: '배송 중' } },
] as const

const addresses: Readonly<Record<string, string>> = {
  'ORD-3101': '서울 마포구 월드컵북로 21',
  'ORD-3102': '부산 해운대구 센텀중앙로 55',
  'ORD-3103': '대전 유성구 대학로 99',
}

const emit = defineEmits<{ confirm: [orderID: string] }>()

const grid = useDataGrid({
  source: request => ({
    ...request, rows: orders, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: orders.length },
    visibleRowCount: { kind: 'known', value: orders.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'customer' }, { id: 'status' }], headers: [] },
    removedRowIDs: [],
  }),
  defaultDetailExpansion: ['ORD-3102'],
})

const DataGrid = createDataGridComponents(grid)
</script>

<template>
  <DataGrid.Provider>
    <DataGrid.Root aria-label="주문 목록">
      <DataGrid.Header>
        <DataGrid.HeaderRow>
          <DataGrid.ColumnHeader column="customer">고객</DataGrid.ColumnHeader>
          <DataGrid.ColumnHeader column="status">상태</DataGrid.ColumnHeader>
        </DataGrid.HeaderRow>
      </DataGrid.Header>
      <DataGrid.Body>
        <template #default="{ row }">
          <DataGrid.Cell column="customer">
            <DataGrid.DetailDisclosure :aria-label="`${row.cells.customer} 배송지`">
              <ChevronRight aria-hidden="true" />
            </DataGrid.DetailDisclosure>
            {{ row.cells.customer }}
          </DataGrid.Cell>
          <DataGrid.Cell column="status">{{ row.cells.status }}</DataGrid.Cell>
        </template>
        <template #detail="{ row }">
          <span>배송지 {{ addresses[row.id] }}</span>
          <UIButton size="sm" variant="outline" @click="emit('confirm', row.id)">배송지 확인</UIButton>
        </template>
      </DataGrid.Body>
    </DataGrid.Root>
  </DataGrid.Provider>
</template>
