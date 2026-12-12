<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataGrid>[0]>

// `semantics` decides how a merged cell reaches assistive technology. It is read when the grid is made.
const { resolve, initialView, query, semantics = 'visual' } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
  semantics?: 'visual' | 'merged'
}>()

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const
const length = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

const grid = useDataGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
  spanSemantics: semantics,
  // A track whose artist is not known yet lets its title use the artist column as well.
  spanPolicies: { colSpan: { wide: row => row.cells['artist'] === null ? 2 : 1 } },
})
const DataGrid = createDataGridComponents(grid)
</script>

<template>
  <DataGrid.Provider>
    <DataGrid.Root aria-label="장르별 플레이리스트">
      <DataGrid.Header>
        <DataGrid.HeaderRow>
          <DataGrid.ColumnHeader column="genre">장르</DataGrid.ColumnHeader>
          <DataGrid.ColumnHeader column="title">곡명</DataGrid.ColumnHeader>
          <DataGrid.ColumnHeader column="artist">아티스트</DataGrid.ColumnHeader>
          <DataGrid.ColumnHeader column="durationSeconds" data-opus-tabular-align="end">길이</DataGrid.ColumnHeader>
        </DataGrid.HeaderRow>
      </DataGrid.Header>
      <DataGrid.Body v-slot="{ row }">
        <DataGrid.Cell column="genre">{{ row.cells.genre }}</DataGrid.Cell>
        <DataGrid.Cell column="title">{{ row.cells.title }}</DataGrid.Cell>
        <DataGrid.Cell column="artist">{{ row.cells.artist }}</DataGrid.Cell>
        <DataGrid.Cell column="durationSeconds" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ length(Number(row.cells.durationSeconds)) }}</DataGrid.Cell>
      </DataGrid.Body>
    </DataGrid.Root>
  </DataGrid.Provider>
</template>
