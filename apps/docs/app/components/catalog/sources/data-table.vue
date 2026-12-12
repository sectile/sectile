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
const DataTable = createDataTableComponents(table)

const number = new Intl.NumberFormat('ko-KR')
</script>

<template>
  <div class="catalog" data-opus-tabular-scroll role="region" aria-label="소장 도서 스크롤 영역" tabindex="0">
    <DataTable.Provider>
      <DataTable.Root aria-label="소장 도서">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="callNumber">청구기호</DataTable.ColumnHeader>
            <!-- Only the columns a reader would reorder carry a sort trigger. -->
            <DataTable.ColumnHeader column="title">
              도서명
              <DataTable.SortTrigger column="title" aria-label="도서명 정렬" />
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="author">저자</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="category">분류</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="status">대출 상태</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="loanCount" data-opus-tabular-align="end">
              누적 대출
              <DataTable.SortTrigger column="loanCount" aria-label="누적 대출 정렬" />
            </DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body v-slot="{ row }">
          <DataTable.Cell column="callNumber" data-opus-tabular-numeric>{{ row.cells.callNumber }}</DataTable.Cell>
          <DataTable.Cell column="title" data-opus-tabular-primary>{{ row.cells.title }}</DataTable.Cell>
          <DataTable.Cell column="author">{{ row.cells.author }}</DataTable.Cell>
          <DataTable.Cell column="category">{{ row.cells.category }}</DataTable.Cell>
          <DataTable.Cell column="status">
            <UIBadge dot :tone="row.cells.status === '대출 가능' ? 'success' : row.cells.status === '정리 중' ? 'neutral' : 'warning'">{{ row.cells.status }}</UIBadge>
          </DataTable.Cell>
          <DataTable.Cell column="loanCount" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ number.format(Number(row.cells.loanCount)) }}회</DataTable.Cell>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
  </div>
</template>
