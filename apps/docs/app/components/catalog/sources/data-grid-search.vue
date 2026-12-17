<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'
import { watch, watchEffect } from 'vue'

type Options = NonNullable<Parameters<typeof useDataGrid>[0]>

// `resolve` applies the filters of the query.
const { resolve, initialView, query } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
}>()

// While `enabled` is false the search text stays but filters nothing.
const search = defineModel<string>('search', { default: '' })
const enabled = defineModel<boolean>('enabled', { default: true })

// How many rows match the search, for the application to show.
const matching = defineModel<number>('matching')

// The grid's load status, for the application to show while a search is on its way or has failed.
const status = defineModel<ReturnType<typeof useDataGrid>['status']['value']>('status', { default: 'not-loaded' })

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const grid = useDataGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
})
const DataGrid = createDataGridComponents(grid)

// One global search filter looks for every word in the title and the artist; a blank or disabled search removes it.
watch(() => [search.value, enabled.value] as const, ([text, on]) => {
  if (on && text.trim() !== '') {
    grid.dispatch({ type: 'set-filter', filter: { id: 'search', scope: 'global', predicate: 'search', value: { text, columnIDs: ['title', 'artist'] } } })
  } else {
    grid.dispatch({ type: 'remove-filter', id: 'search' })
  }
})

watch(grid.status, value => { status.value = value }, { immediate: true })

watchEffect(() => {
  const state = grid.acceptedViewState.value
  const count = state.kind === 'none' ? undefined : state.view.matchingLeafCount
  matching.value = count?.kind === 'known' ? count.value : undefined
})
</script>

<template>
  <div class="playlist-toolbar">
    <UISearchField v-model="search" class="playlist-toolbar__search" label="곡 검색" size="sm" placeholder="곡명이나 아티스트" />
    <UISwitch v-model="enabled" label="검색 적용" size="sm" />
  </div>
  <div class="playlist" data-opus-tabular-scroll role="region" aria-label="곡 검색 스크롤 영역" tabindex="0">
    <DataGrid.Provider>
      <DataGrid.Root aria-label="곡 검색">
        <DataGrid.Header>
          <DataGrid.HeaderRow>
            <DataGrid.ColumnHeader column="title">곡명</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="artist">아티스트</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="genre">장르</DataGrid.ColumnHeader>
          </DataGrid.HeaderRow>
        </DataGrid.Header>
        <DataGrid.Body>
          <template #default="{ row }">
            <DataGrid.Cell column="title">{{ row.cells.title }}</DataGrid.Cell>
            <DataGrid.Cell column="artist">{{ row.cells.artist }}</DataGrid.Cell>
            <DataGrid.Cell column="genre">{{ row.cells.genre }}</DataGrid.Cell>
          </template>
        </DataGrid.Body>
      </DataGrid.Root>
    </DataGrid.Provider>
  </div>
</template>

<style scoped>
.playlist-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-sm) var(--opus-space-md);
  margin-block-end: var(--opus-space-sm);
}

.playlist-toolbar__search {
  flex: 1 1 12rem;
  max-inline-size: 20rem;
}

.playlist {
  block-size: 18rem;
}
</style>
