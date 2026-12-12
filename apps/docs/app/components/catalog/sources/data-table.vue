<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

// `source` answers each request with the rows of one page in the order the query asks for.
const { source, initialView } = defineProps<{
  source: Options['source']
  initialView: Options['initialView']
}>()

const table = useDataTable({
  source,
  initialView,
  defaultAccessState: { kind: 'page', page: 1, itemsPerPage: 10, visibleRowCount: null, pagination: null },
})
const Table = createDataTableComponents(table)

const columns = [
  { id: 'callNumber', label: '청구기호' }, { id: 'title', label: '도서명' }, { id: 'author', label: '저자' },
  { id: 'category', label: '분류' }, { id: 'status', label: '대출 상태' }, { id: 'loanCount', label: '누적 대출' },
] as const

const number = new Intl.NumberFormat('ko-KR')
</script>

<template>
  <div class="catalog" data-opus-tabular-scroll role="region" aria-label="소장 도서 스크롤 영역" tabindex="0">
    <Table.Provider>
      <Table.Root aria-label="소장 도서">
        <Table.Header>
          <Table.HeaderRow>
            <Table.ColumnHeader v-for="column in columns" :key="column.id" :column="column.id" :data-opus-tabular-align="column.id === 'loanCount' ? 'end' : undefined">
              {{ column.label }}
              <Table.SortTrigger :column="column.id" :aria-label="`${column.label} 정렬`" />
            </Table.ColumnHeader>
          </Table.HeaderRow>
        </Table.Header>
        <Table.Body v-slot="{ row }">
          <Table.Cell column="callNumber" data-opus-tabular-numeric>{{ row.cells.callNumber }}</Table.Cell>
          <Table.Cell column="title" data-opus-tabular-primary>{{ row.cells.title }}</Table.Cell>
          <Table.Cell column="author">{{ row.cells.author }}</Table.Cell>
          <Table.Cell column="category">{{ row.cells.category }}</Table.Cell>
          <Table.Cell column="status">
            <UIBadge dot :tone="row.cells.status === '대출 가능' ? 'success' : row.cells.status === '정리 중' ? 'neutral' : 'warning'">{{ row.cells.status }}</UIBadge>
          </Table.Cell>
          <Table.Cell column="loanCount" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ number.format(Number(row.cells.loanCount)) }}회</Table.Cell>
        </Table.Body>
      </Table.Root>
    </Table.Provider>
  </div>
</template>
