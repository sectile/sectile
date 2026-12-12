<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataTableComponents, useDataTable } from '@sectile/opus'

const tasks = [
  { kind: 'leaf', id: 'T-101', cells: { title: '결제 오류 확인', owner: '민지' } },
  { kind: 'leaf', id: 'T-102', cells: { title: '검색 결과 정렬', owner: '도윤' } },
  { kind: 'leaf', id: 'T-103', cells: { title: '알림 문구 정리', owner: '서연' } },
] as const

const comments: Readonly<Record<string, string>> = {
  'T-101': '카드사 응답이 늦을 때 두 번 결제되는 경우를 확인합니다.',
  'T-102': '이름이 같은 항목은 최근 수정일 순서로 보여 줍니다.',
  'T-103': '오류 문구에서 시스템 용어를 쉬운 말로 바꿉니다.',
}

// The page owns which details are open, so it can save and restore them.
const opened = defineModel<readonly string[]>('opened', { default: () => [] })

const table = useDataTable({
  source: request => ({
    ...request, rows: tasks, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: tasks.length },
    visibleRowCount: { kind: 'known', value: tasks.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'title' }, { id: 'owner' }], headers: [] },
    removedRowIDs: [],
  }),
  detailExpansion: opened,
  onDetailExpansionChange: ids => { opened.value = ids },
})

const Table = createDataTableComponents(table)
</script>

<template>
  <Table.Provider>
    <Table.Root aria-label="작업 목록">
      <Table.Header>
        <Table.HeaderRow>
          <Table.ColumnHeader column="title">작업</Table.ColumnHeader>
          <Table.ColumnHeader column="owner">담당</Table.ColumnHeader>
        </Table.HeaderRow>
      </Table.Header>
      <Table.Body>
        <template #default="{ row }">
          <Table.Cell column="title">
            <Table.DetailDisclosure :aria-label="`${row.cells.title} 메모`">
              <ChevronRight aria-hidden="true" />
            </Table.DetailDisclosure>
            {{ row.cells.title }}
          </Table.Cell>
          <Table.Cell column="owner">{{ row.cells.owner }}</Table.Cell>
        </template>
        <template #detail="{ row }">
          <p>{{ comments[row.id] }}</p>
        </template>
      </Table.Body>
    </Table.Root>
  </Table.Provider>
</template>
