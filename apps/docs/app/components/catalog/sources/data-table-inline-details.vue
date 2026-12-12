<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataTableComponents, useDataTable } from '@sectile/opus'

const books = [
  { kind: 'leaf', id: 'BK-018', cells: { name: '새벽의 도서관', loanCount: 1840 } },
  { kind: 'leaf', id: 'BK-027', cells: { name: '골목길 지도 읽기', loanCount: 612 } },
  { kind: 'leaf', id: 'BK-031', cells: { name: '바다를 건너는 새', loanCount: 320 } },
] as const

const notes: Readonly<Record<string, string>> = {
  'BK-018': '중앙도서관 문학 서가에 있으며 올해 가장 많이 대출된 소설입니다.',
  'BK-027': '동백분관 사회과학 서가에 있고 지역 연구 모임에서 자주 찾습니다.',
  'BK-031': '물빛분관 자연과학 서가에 있으며 어린이 독서 모임 추천 도서입니다.',
}

const opened = defineModel<readonly string[]>('opened', { default: () => ['BK-027'] })

const number = new Intl.NumberFormat('ko-KR')

const table = useDataTable({
  source: request => ({
    ...request, rows: books, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: books.length },
    visibleRowCount: { kind: 'known', value: books.length },
    columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'name' }, { id: 'loanCount' }], headers: [] },
    removedRowIDs: [],
  }),
  defaultDetailExpansion: opened.value,
  onDetailExpansionChange: ids => { opened.value = ids },
})

const DataTable = createDataTableComponents(table)
</script>

<template>
  <DataTable.Provider>
    <DataTable.Root aria-label="인기 도서">
      <DataTable.Header>
        <DataTable.HeaderRow>
          <DataTable.ColumnHeader column="name">도서명</DataTable.ColumnHeader>
          <DataTable.ColumnHeader column="loanCount" data-opus-tabular-align="end">누적 대출</DataTable.ColumnHeader>
        </DataTable.HeaderRow>
      </DataTable.Header>
      <DataTable.Body>
        <template #default="{ row }">
          <DataTable.Cell column="name">
            <DataTable.DetailDisclosure :aria-label="`${row.cells.name} 상세`">
              <ChevronRight aria-hidden="true" />
            </DataTable.DetailDisclosure>
            {{ row.cells.name }}
          </DataTable.Cell>
          <DataTable.Cell column="loanCount" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ number.format(row.cells.loanCount) }}회</DataTable.Cell>
        </template>
        <template #detail="{ row }">
          <p>{{ notes[row.id] }}</p>
        </template>
      </DataTable.Body>
    </DataTable.Root>
  </DataTable.Provider>
</template>
