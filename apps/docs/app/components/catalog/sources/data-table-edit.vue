<script setup lang="ts">
import { createDataTableComponents, createTabularSource, useDataTable } from '@sectile/opus'

const message = defineModel<string>('message', { default: '' })

let services = [
  { kind: 'leaf' as const, id: 'docs', cells: { name: '문서', enabled: true } },
  { kind: 'leaf' as const, id: 'search', cells: { name: '검색', enabled: false } },
  { kind: 'leaf' as const, id: 'billing', cells: { name: '결제', enabled: true } },
]

const table = useDataTable({
  source: createTabularSource({
    columns: [{ id: 'name' }, { id: 'enabled', capabilities: ['edit'] }],
    source: { read: () => ({ rows: services }) },
  }),
  // 표의 편집기는 값이 바뀔 때 바로 확정을 요청합니다. 결제는 서버가 거절하는 서비스입니다.
  commitValue: async ({ changes }) => {
    await new Promise(resolve => setTimeout(resolve, 600))
    for (const { cell, value } of changes) {
      if (cell.rowID === 'billing') throw new Error('결제 서비스는 지금 바꿀 수 없습니다.')
      services = services.map(row => row.id === cell.rowID ? { ...row, cells: { ...row.cells, enabled: Boolean(value) } } : row)
      message.value = `${value ? '사용' : '중지'}으로 저장했습니다.`
    }
    table.reload()
  },
  onCommitError: (error: unknown) => { message.value = error instanceof Error ? error.message : '저장하지 못했습니다.' },
})

const Table = createDataTableComponents(table)
</script>

<template>
  <Table.Provider>
    <Table.Root aria-label="서비스 사용 여부">
      <Table.Header>
        <Table.HeaderRow>
          <Table.ColumnHeader column="name">서비스</Table.ColumnHeader>
          <Table.ColumnHeader column="enabled">사용</Table.ColumnHeader>
        </Table.HeaderRow>
      </Table.Header>
      <Table.Body v-slot="{ row }">
        <Table.Cell column="name">{{ row.cells.name }}</Table.Cell>
        <Table.Cell v-slot="{ cellState }" column="enabled">
          <Table.Editor column="enabled" type="checkbox" commit-on="change" :checked="row.cells.enabled" :aria-label="`${row.cells.name} 사용`" />
          <span v-if="cellState === 'saving'"> 저장 중</span>
          <span v-else-if="cellState === 'save-failed'"> 저장하지 못했습니다</span>
        </Table.Cell>
      </Table.Body>
    </Table.Root>
  </Table.Provider>
</template>
