<script lang="ts">
export interface SortRule {
  readonly columnID: string
  readonly direction: 'ascending' | 'descending'
}
</script>

<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'
import { watch } from 'vue'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

// `source` receives the sort rules in priority order: a tie on the first rule falls through to the next.
const { source, initialView } = defineProps<{
  source: Options['source']
  initialView: Options['initialView']
}>()

const sort = defineModel<readonly SortRule[]>('sort', { default: () => [] })

const table = useDataTable({
  source,
  initialView,
  defaultAccessState: { kind: 'page', page: 1, itemsPerPage: 8, visibleRowCount: null, pagination: null },
  onQueryChange: query => { sort.value = query.sort },
})
const DataTable = createDataTableComponents(table)

// The table's load status, for the application to show while a sort is on its way or has failed.
const status = defineModel<typeof table.status.value>('status', { default: 'not-loaded' })
watch(table.status, value => { status.value = value }, { immediate: true })
</script>

<template>
  <div class="catalog" data-opus-tabular-scroll role="region" aria-label="정렬할 도서 스크롤 영역" tabindex="0">
    <DataTable.Provider>
      <DataTable.Root aria-label="소장 도서">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="callNumber">청구기호</DataTable.ColumnHeader>
            <!-- Only the columns worth reordering carry a sort trigger. -->
            <DataTable.ColumnHeader column="title">
              도서명
              <DataTable.SortTrigger column="title" value-kind="text" aria-label="도서명 정렬" />
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="author">
              저자
              <DataTable.SortTrigger column="author" value-kind="text" aria-label="저자 정렬" />
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="category">분류</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="publishedYear" data-opus-tabular-align="end">
              출판연도
              <DataTable.SortTrigger column="publishedYear" value-kind="number" aria-label="출판연도 정렬" />
            </DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body>
          <template #default="{ row }">
            <DataTable.Cell column="callNumber" data-opus-tabular-numeric>{{ row.cells.callNumber }}</DataTable.Cell>
            <DataTable.Cell column="title" data-opus-tabular-primary>{{ row.cells.title }}</DataTable.Cell>
            <DataTable.Cell column="author">{{ row.cells.author }}</DataTable.Cell>
            <DataTable.Cell column="category">{{ row.cells.category }}</DataTable.Cell>
            <DataTable.Cell column="publishedYear" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.publishedYear }}</DataTable.Cell>
          </template>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
  </div>
</template>
