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
    message.value = '저장하는 중입니다.'
    for (const { cell, value } of changes) {
      await commit(cell.rowID, cell.columnID, value)
      message.value = `${value ? '예약을 받는 도서' : '예약을 받지 않는 도서'}로 저장했습니다.`
    }
    table.reload()
  },
  onCommitError: (error: unknown) => { message.value = `저장하지 못했습니다. ${error instanceof Error ? error.message : ''}`.trim() },
})

const DataTable = createDataTableComponents(table)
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
          <UITabularCheckboxEditor column="reservable" commit-on="change" :checked="Boolean(row.cells.reservable)" :aria-label="`${row.cells.title} 예약 허용`" />
          <span v-if="cellState === 'saving'"> 저장 중</span>
          <span v-else-if="cellState === 'save-failed'"> 저장하지 못했습니다</span>
        </DataTable.Cell>
      </DataTable.Body>
    </DataTable.Root>
  </DataTable.Provider>
</template>
