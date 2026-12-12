<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

const { source, initialView } = defineProps<{
  source: Options['source']
  initialView: Options['initialView']
}>()

const table = useDataTable({
  source,
  initialView,
  defaultAccessState: { kind: 'page', page: 1, itemsPerPage: 6, visibleRowCount: null, pagination: null },
})
const DataTable = createDataTableComponents(table)
</script>

<template>
  <!-- In a right to left host the first column sits at the right and the sort buttons follow the direction of the heading text. -->
  <UIHostProvider direction="rtl">
    <div dir="rtl" data-opus-tabular-scroll tabindex="0" role="region" aria-label="오른쪽에서 왼쪽으로 표시한 도서 스크롤 영역">
      <DataTable.Provider>
        <DataTable.Root aria-label="오른쪽에서 왼쪽으로 표시한 도서 목록">
          <DataTable.Header>
            <DataTable.HeaderRow>
              <DataTable.ColumnHeader column="title">
                도서명
                <DataTable.SortTrigger column="title" aria-label="도서명 정렬" />
              </DataTable.ColumnHeader>
              <DataTable.ColumnHeader column="author">저자</DataTable.ColumnHeader>
              <DataTable.ColumnHeader column="publishedYear" data-opus-tabular-align="end">
                출판연도
                <DataTable.SortTrigger column="publishedYear" aria-label="출판연도 정렬" />
              </DataTable.ColumnHeader>
            </DataTable.HeaderRow>
          </DataTable.Header>
          <DataTable.Body v-slot="{ row }">
            <DataTable.Cell column="title">{{ row.cells.title }}</DataTable.Cell>
            <DataTable.Cell column="author">{{ row.cells.author }}</DataTable.Cell>
            <DataTable.Cell column="publishedYear" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.publishedYear }}</DataTable.Cell>
          </DataTable.Body>
        </DataTable.Root>
      </DataTable.Provider>
    </div>
  </UIHostProvider>
</template>
