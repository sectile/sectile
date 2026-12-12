<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataTableComponents, useDataTable } from '@sectile/opus'

const expenses = [
  { kind: 'leaf', id: 'EX-018', cells: { name: '장비 대여', amount: 86000 } },
  { kind: 'leaf', id: 'EX-027', cells: { name: '회의실 이용', amount: 145000 } },
  { kind: 'leaf', id: 'EX-031', cells: { name: '교통비', amount: 32000 } },
] as const

const notes: Readonly<Record<string, string>> = {
  'EX-018': '워크숍에서 사용할 프로젝터 1대와 화면을 대여했습니다.',
  'EX-027': '외부 인터뷰 3회에 사용한 회의실 비용입니다.',
  'EX-031': '행사 장소까지 이동하며 사용한 교통비입니다.',
}

const opened = defineModel<readonly string[]>('opened', { default: () => ['EX-027'] })

const won = new Intl.NumberFormat('ko-KR')

const table = useDataTable({
  source: request => ({
    ...request, rows: expenses, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: expenses.length },
    visibleRowCount: { kind: 'known', value: expenses.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'name' }, { id: 'amount' }], headers: [] },
    removedRowIDs: [],
  }),
  defaultDetailExpansion: opened.value,
  onDetailExpansionChange: ids => { opened.value = ids },
})

const Table = createDataTableComponents(table)
</script>

<template>
  <Table.Provider>
    <Table.Root aria-label="비용 내역">
      <Table.Header>
        <Table.HeaderRow>
          <Table.ColumnHeader column="name">항목</Table.ColumnHeader>
          <Table.ColumnHeader column="amount" data-opus-tabular-align="end">금액</Table.ColumnHeader>
        </Table.HeaderRow>
      </Table.Header>
      <Table.Body>
        <template #default="{ row }">
          <Table.Cell column="name">
            <Table.DetailDisclosure :aria-label="`${row.cells.name} 상세`">
              <ChevronRight aria-hidden="true" />
            </Table.DetailDisclosure>
            {{ row.cells.name }}
          </Table.Cell>
          <Table.Cell column="amount" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ won.format(row.cells.amount) }}원</Table.Cell>
        </template>
        <template #detail="{ row }">
          <p>{{ notes[row.id] }}</p>
        </template>
      </Table.Body>
    </Table.Root>
  </Table.Provider>
</template>
