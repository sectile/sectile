<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'
import { computed, watch, watchEffect } from 'vue'

type Options = NonNullable<Parameters<typeof useDataGrid>[0]>

// `resolve` applies the filters of the query. `genres` are the choices of the genre filter.
const { resolve, initialView, query, genres } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
  genres: readonly string[]
}>()

// How many rows match the filters, for the application to show.
const matching = defineModel<number>('matching')

// The grid's load status, for the application to show while a filter is on its way or has failed.
const status = defineModel<ReturnType<typeof useDataGrid>['status']['value']>('status', { default: 'not-loaded' })

const filterID = 'genre-filter'
const options = [{ value: 'all', label: '전체 장르' }, ...genres.map(genre => ({ value: genre, label: genre }))]
const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const grid = useDataGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
})
const DataGrid = createDataGridComponents(grid)

// The select reads and writes the genre filter of the query: a value sets it and "all" removes it.
const genreFilter = computed({
  get() {
    const filter = grid.snapshot.value.tabular.state.query.filters.find(candidate => candidate.id === filterID)
    return String(filter?.value ?? 'all')
  },
  set(genre: string | null) {
    if (genre && genre !== 'all') {
      grid.dispatch({ type: 'set-filter', filter: { id: filterID, scope: 'column', columnID: 'genre', predicate: 'equals', value: genre } })
    } else {
      grid.dispatch({ type: 'remove-filter', id: filterID })
    }
  },
})

watch(grid.status, value => { status.value = value }, { immediate: true })

watchEffect(() => {
  const state = grid.acceptedViewState.value
  const count = state.kind === 'none' ? undefined : state.view.matchingLeafCount
  matching.value = count?.kind === 'known' ? count.value : undefined
})
</script>

<template>
  <div class="playlist" data-opus-tabular-scroll role="region" aria-label="곡 목록 스크롤 영역" tabindex="0">
    <DataGrid.Provider>
      <DataGrid.Root aria-label="장르 필터">
        <DataGrid.Header>
          <DataGrid.HeaderRow>
            <DataGrid.ColumnHeader column="title">곡명</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="artist">아티스트</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="genre">
              장르
              <UITabularFilterPopover label="장르 필터" :controller="grid" column="genre" predicate="equals" :id="filterID">
                <UISelect v-model="genreFilter" label="장르 선택" size="sm" content-width="trigger" :options />
              </UITabularFilterPopover>
            </DataGrid.ColumnHeader>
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
.playlist {
  block-size: 18rem;
}
</style>
