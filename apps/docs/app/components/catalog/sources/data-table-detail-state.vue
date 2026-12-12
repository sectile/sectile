<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataTableComponents, useDataTable } from '@sectile/opus'

const tasks = [
  { kind: 'leaf', id: 'T-101', cells: { title: '새벽의 도서관', owner: '김해든' } },
  { kind: 'leaf', id: 'T-102', cells: { title: '골목길 지도 읽기', owner: '윤다온' } },
  { kind: 'leaf', id: 'T-103', cells: { title: '바다를 건너는 새', owner: '한서윤' } },
] as const

const comments: Readonly<Record<string, string>> = {
  'T-101': '표지가 헐어 다음 달에 새 책으로 교체할 예정입니다.',
  'T-102': '지역 연구 모임이 단체 대출을 요청해 열 권을 따로 보관합니다.',
  'T-103': '2권 이후는 아직 입고되지 않아 구입 요청을 넣어 두었습니다.',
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

const DataTable = createDataTableComponents(table)
</script>

<template>
  <DataTable.Provider>
    <DataTable.Root aria-label="도서 관리 메모">
      <DataTable.Header>
        <DataTable.HeaderRow>
          <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
          <DataTable.ColumnHeader column="owner">저자</DataTable.ColumnHeader>
        </DataTable.HeaderRow>
      </DataTable.Header>
      <DataTable.Body>
        <template #default="{ row }">
          <DataTable.Cell column="title">
            <DataTable.DetailDisclosure :aria-label="`${row.cells.title} 메모`">
              <ChevronRight aria-hidden="true" />
            </DataTable.DetailDisclosure>
            {{ row.cells.title }}
          </DataTable.Cell>
          <DataTable.Cell column="owner">{{ row.cells.owner }}</DataTable.Cell>
        </template>
        <template #detail="{ row }">
          <p>{{ comments[row.id] }}</p>
        </template>
      </DataTable.Body>
    </DataTable.Root>
  </DataTable.Provider>
</template>
