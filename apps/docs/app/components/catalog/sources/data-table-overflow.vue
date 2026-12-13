<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

// Cells and headers keep one line and cut a long value with an ellipsis. `table` lets every cell of the table wrap,
// and `title` lets only the title column wrap, through the `overflow` of the root or the attribute of a header and its cells.
const { source, initialView, wrap = 'none' } = defineProps<{
  source: Options['source']
  initialView: Options['initialView']
  wrap?: 'none' | 'title' | 'table'
}>()

const table = useDataTable({
  source,
  initialView,
  defaultAccessState: { kind: 'page', page: 1, itemsPerPage: 6, visibleRowCount: null, pagination: null },
})
const DataTable = createDataTableComponents(table)
</script>

<template>
  <div class="catalog" data-opus-tabular-scroll role="region" aria-label="긴 도서명 스크롤 영역" tabindex="0">
    <DataTable.Provider>
      <DataTable.Root aria-label="긴 도서명" :overflow="wrap === 'table' ? 'wrap' : undefined">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="title" :data-opus-tabular-overflow="wrap === 'title' ? 'wrap' : undefined">도서명</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="author">저자</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="branch">소장 도서관</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body>
          <template #default="{ row }">
            <DataTable.Cell column="title" data-opus-tabular-primary :data-opus-tabular-overflow="wrap === 'title' ? 'wrap' : undefined">{{ row.cells.title }}</DataTable.Cell>
            <DataTable.Cell column="author">{{ row.cells.author }}</DataTable.Cell>
            <DataTable.Cell column="branch">{{ row.cells.branch }}</DataTable.Cell>
          </template>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
  </div>
</template>
