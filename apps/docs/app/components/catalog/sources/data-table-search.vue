<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'
import { watch, watchEffect } from 'vue'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

// `source` applies the filters of the query. While `enabled` is false the search text stays but filters nothing.
const { source, initialView, search = '', enabled = true } = defineProps<{
  source: Options['source']
  initialView: Options['initialView']
  search?: string
  enabled?: boolean
}>()

// How many titles match the search, for the application to show.
const matching = defineModel<number>('matching')

const table = useDataTable({
  source,
  initialView,
  defaultAccessState: { kind: 'page', page: 1, itemsPerPage: 8, visibleRowCount: null, pagination: null },
})
const DataTable = createDataTableComponents(table)

// The table's load status, for the application to show while a search is on its way or has failed.
const status = defineModel<typeof table.status.value>('status', { default: 'not-loaded' })
watch(table.status, value => { status.value = value }, { immediate: true })

// One global search filter looks for every word in the title and the author; a blank or disabled search removes it.
watch(() => [search, enabled] as const, ([text, on]) => {
  if (on && text.trim() !== '') {
    table.dispatch({ type: 'set-filter', filter: { id: 'search', scope: 'global', predicate: 'search', value: { text, columnIDs: ['title', 'author'] } } })
  } else {
    table.dispatch({ type: 'remove-filter', id: 'search' })
  }
})

watchEffect(() => {
  const state = table.acceptedViewState.value
  const count = state.kind === 'none' ? undefined : state.view.matchingLeafCount
  matching.value = count?.kind === 'known' ? count.value : undefined
})
</script>

<template>
  <div class="catalog" data-opus-tabular-scroll role="region" aria-label="검색한 도서 스크롤 영역" tabindex="0">
    <DataTable.Provider>
      <DataTable.Root aria-label="도서 검색">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader column="callNumber">청구기호</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="title">도서명</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="author">저자</DataTable.ColumnHeader>
            <DataTable.ColumnHeader column="category">분류</DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body>
          <template #default="{ row }">
            <DataTable.Cell column="callNumber" data-opus-tabular-numeric>{{ row.cells.callNumber }}</DataTable.Cell>
            <DataTable.Cell column="title" data-opus-tabular-primary>{{ row.cells.title }}</DataTable.Cell>
            <DataTable.Cell column="author">{{ row.cells.author }}</DataTable.Cell>
            <DataTable.Cell column="category">{{ row.cells.category }}</DataTable.Cell>
          </template>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
  </div>
</template>
