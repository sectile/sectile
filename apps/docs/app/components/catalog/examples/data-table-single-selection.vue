<script setup lang="ts">
import { createDataTableComponents, useDataTable, useDataTableContext } from '@sectile/opus'
import { defineComponent, h } from 'vue'

const plans = [
  { kind: 'leaf', id: 'basic', cells: { selected: null, name: '기본', seats: '3명' } },
  { kind: 'leaf', id: 'team', cells: { selected: null, name: '팀', seats: '20명' } },
  { kind: 'leaf', id: 'business', cells: { selected: null, name: '비즈니스', seats: '100명' } },
] as const

const table = useDataTable({
  selectionMode: 'single',
  source: (request) => ({
    ...request,
    rows: plans,
    viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: plans.length },
    visibleRowCount: { kind: 'known', value: plans.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'selected' }, { id: 'name' }, { id: 'seats' }], headers: [] },
    removedRowIDs: [],
  }),
})
const DataTable = createDataTableComponents(table)

const PlanSummary = defineComponent({
  setup() {
    const { rowSelection } = useDataTableContext()
    return () => {
      const value = rowSelection.value
      const plan = value.kind === 'explicit-rows' ? plans.find(item => item.id === value.rowIDs[0]) : undefined
      return h('p', { 'aria-live': 'polite' }, plan ? `${plan.cells.name} 요금제를 선택했습니다.` : '선택한 요금제가 없습니다.')
    }
  },
})
</script>

<template>
  <div>
    <DataTable.Provider>
      <DataTable.Root>
        <DataTable.Caption>요금제</DataTable.Caption>
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="selected">선택</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="name">이름</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="seats">사용 인원</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body v-slot="{ row }">
          <DataTable.Cell column="selected">
            <DataTable.SelectionControl name="plan" :value="row.id" :aria-label="`${row.cells.name} 선택`" />
          </DataTable.Cell>
          <DataTable.Cell column="name">{{ row.cells.name }}</DataTable.Cell>
          <DataTable.Cell column="seats">{{ row.cells.seats }}</DataTable.Cell>
        </DataTable.Body>
      </DataTable.Root>
      <PlanSummary />
    </DataTable.Provider>
  </div>
</template>
