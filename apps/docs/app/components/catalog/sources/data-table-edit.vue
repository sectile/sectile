<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

// `commit` saves one new value on the service and rejects when the service refuses it.
const { source, commit } = defineProps<{
  source: Options['source']
  commit: (rowID: string, columnID: string, value: unknown) => Promise<void>
}>()

const message = defineModel<string>('message', { default: '' })

const table = useDataTable({
  source,
  defaultAccessState: { kind: 'page', page: 1, itemsPerPage: 8, visibleRowCount: null, pagination: null },
  // The table's editor asks to commit as soon as its value changes.
  commitValue: async ({ changes }) => {
    for (const { cell, value } of changes) {
      await commit(cell.rowID, cell.columnID, value)
      message.value = `${value ? '예약을 받는 도서' : '예약을 받지 않는 도서'}로 저장했습니다.`
    }
    table.reload()
  },
  onCommitError: (error: unknown) => { message.value = error instanceof Error ? error.message : '저장하지 못했습니다.' },
})

const DataTable = createDataTableComponents(table)

// The checkbox only asks for the change; the cell shows the new value once the service has saved it.
function reserve(rowID: string, value: boolean) {
  table.dispatch({ type: 'commit-values', changes: [{ cell: { rowID, columnID: 'reservable' }, value }] })
}
</script>

<template>
  <DataTable.Provider>
    <DataTable.Root aria-label="도서 예약 허용 여부">
      <DataTable.Header>
        <DataTable.HeaderRow>
          <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
          <DataTable.ColumnHeader column="reservable">예약 허용</DataTable.ColumnHeader>
        </DataTable.HeaderRow>
      </DataTable.Header>
      <DataTable.Body v-slot="{ row }">
        <DataTable.Cell column="title">{{ row.cells.title }}</DataTable.Cell>
        <DataTable.Cell v-slot="{ cellState }" column="reservable">
          <UICheckbox size="sm" :model-value="Boolean(row.cells.reservable)" :disabled="cellState === 'saving'" :aria-label="`${row.cells.title} 예약 허용`" @update:model-value="reserve(row.id, $event === true)" />
          <span v-if="cellState === 'saving'"> 저장 중</span>
          <span v-else-if="cellState === 'save-failed'"> 저장하지 못했습니다</span>
        </DataTable.Cell>
      </DataTable.Body>
    </DataTable.Root>
  </DataTable.Provider>
</template>
