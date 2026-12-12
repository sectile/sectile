<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataGrid>[0]>

const { resolve, initialView, query } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
}>()

// The cells between the two ends of the range, as the grid reports them: the first cell picked and the cell the range reached.
const range = defineModel<string>('range', { default: '' })
const labels: Readonly<Record<string, string>> = { title: '곡명', artist: '아티스트', bpm: '템포', plays: '재생 수' }

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const grid = useDataGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
  cellSelection: true,
  onCellRangeChange: value => {
    range.value = value === null ? '' : `${value.anchor.rowID}의 ${labels[value.anchor.columnID]} 칸에서 ${value.focus.rowID}의 ${labels[value.focus.columnID]} 칸까지`
  },
})
const DataGrid = createDataGridComponents(grid)
</script>

<template>
  <div class="tracks" role="region" aria-label="곡 목록 스크롤 영역" tabindex="0">
    <DataGrid.Provider>
      <DataGrid.Root aria-label="곡 셀 범위">
        <DataGrid.Header>
          <DataGrid.HeaderRow>
            <DataGrid.ColumnHeader column="title">곡명</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="artist">아티스트</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="bpm" data-opus-tabular-align="end">템포</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="plays" data-opus-tabular-align="end">재생 수</DataGrid.ColumnHeader>
          </DataGrid.HeaderRow>
        </DataGrid.Header>
        <DataGrid.Body v-slot="{ row }">
          <DataGrid.Cell column="title">{{ row.cells.title }}</DataGrid.Cell>
          <DataGrid.Cell column="artist">{{ row.cells.artist }}</DataGrid.Cell>
          <DataGrid.Cell column="bpm" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.bpm }}</DataGrid.Cell>
          <DataGrid.Cell column="plays" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.plays }}</DataGrid.Cell>
        </DataGrid.Body>
      </DataGrid.Root>
    </DataGrid.Provider>
  </div>
</template>

<style scoped>
.tracks {
  max-block-size: 18rem;
  overflow: auto;
}
</style>
