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

const Table = createDataTableComponents(table)
</script>

<template>
  <Table.Provider>
    <Table.Root aria-label="도서 예약 허용 여부">
      <Table.Header>
        <Table.HeaderRow>
          <Table.ColumnHeader column="title">도서명</Table.ColumnHeader>
          <Table.ColumnHeader column="reservable">예약 허용</Table.ColumnHeader>
        </Table.HeaderRow>
      </Table.Header>
      <Table.Body v-slot="{ row }">
        <Table.Cell column="title">{{ row.cells.title }}</Table.Cell>
        <Table.Cell v-slot="{ cellState }" column="reservable">
          <Table.Editor column="reservable" type="checkbox" commit-on="change" :checked="Boolean(row.cells.reservable)" :aria-label="`${row.cells.title} 예약 허용`" />
          <span v-if="cellState === 'saving'"> 저장 중</span>
          <span v-else-if="cellState === 'save-failed'"> 저장하지 못했습니다</span>
        </Table.Cell>
      </Table.Body>
    </Table.Root>
  </Table.Provider>
</template>
