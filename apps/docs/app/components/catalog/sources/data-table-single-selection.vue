<script setup lang="ts">
import { createDataTableComponents, useDataTable, useDataTableContext } from '@sectile/opus'
import { defineComponent, watch } from 'vue'

const cards = [
  { kind: 'leaf', id: 'child', cells: { selected: null, name: '어린이 회원', limit: '5권' } },
  { kind: 'leaf', id: 'general', cells: { selected: null, name: '일반 회원', limit: '7권' } },
  { kind: 'leaf', id: 'family', cells: { selected: null, name: '가족 회원', limit: '15권' } },
] as const

// The name of the chosen membership, or undefined while none is chosen.
const chosen = defineModel<string>('chosen')

const table = useDataTable({
  selectionMode: 'single',
  source: (request) => ({
    ...request,
    rows: cards,
    viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: cards.length },
    visibleRowCount: { kind: 'known', value: cards.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'selected' }, { id: 'name' }, { id: 'limit' }], headers: [] },
    removedRowIDs: [],
  }),
})
const DataTable = createDataTableComponents(table)

// A component inside the provider reads the selection from the table's context.
const SelectionWatcher = defineComponent({
  setup() {
    const { rowSelection } = useDataTableContext()
    watch(rowSelection, value => {
      chosen.value = value.kind === 'explicit-rows' ? cards.find(card => card.id === value.rowIDs[0])?.cells.name : undefined
    }, { immediate: true })
    return () => null
  },
})
</script>

<template>
  <DataTable.Provider>
    <DataTable.Root aria-label="회원 유형">
      <DataTable.Header>
        <DataTable.HeaderRow>
          <DataTable.ColumnHeader column="selected">선택</DataTable.ColumnHeader>
          <DataTable.ColumnHeader column="name">유형</DataTable.ColumnHeader>
          <DataTable.ColumnHeader column="limit" data-opus-tabular-align="end">대출 한도</DataTable.ColumnHeader>
        </DataTable.HeaderRow>
      </DataTable.Header>
      <DataTable.Body v-slot="{ row }">
        <DataTable.Cell column="selected">
          <DataTable.SelectionControl name="card" :value="row.id" :aria-label="`${row.cells.name} 선택`" />
        </DataTable.Cell>
        <DataTable.Cell column="name">{{ row.cells.name }}</DataTable.Cell>
        <DataTable.Cell column="limit" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.limit }}</DataTable.Cell>
      </DataTable.Body>
    </DataTable.Root>
    <SelectionWatcher />
  </DataTable.Provider>
</template>
