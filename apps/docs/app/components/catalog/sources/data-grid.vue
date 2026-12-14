<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataGrid>[0]>

const { resolve, initialView, query } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
}>()

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const grid = useDataGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
})
const DataGrid = createDataGridComponents(grid)

const number = new Intl.NumberFormat('ko-KR')
const length = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
</script>

<template>
  <div class="playlist" data-opus-tabular-scroll role="region" aria-label="플레이리스트 스크롤 영역" tabindex="0">
    <DataGrid.Provider>
      <DataGrid.Root aria-label="이달의 플레이리스트">
        <DataGrid.Header>
          <DataGrid.HeaderRow>
            <!-- Only the columns a listener would reorder carry a sort trigger. -->
            <DataGrid.ColumnHeader column="title">
              곡명
              <DataGrid.SortTrigger column="title" aria-label="곡명 정렬" />
            </DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="artist">아티스트</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="genre">장르</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="bpm" data-opus-tabular-align="end">템포</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="durationSeconds" data-opus-tabular-align="end">길이</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="plays" data-opus-tabular-align="end">
              재생 수
              <DataGrid.SortTrigger column="plays" aria-label="재생 수 정렬" />
            </DataGrid.ColumnHeader>
          </DataGrid.HeaderRow>
        </DataGrid.Header>
        <DataGrid.Body v-slot="{ row }">
          <DataGrid.Cell column="title">{{ row.cells.title }}</DataGrid.Cell>
          <DataGrid.Cell column="artist">{{ row.cells.artist }}</DataGrid.Cell>
          <DataGrid.Cell column="genre">{{ row.cells.genre }}</DataGrid.Cell>
          <DataGrid.Cell column="bpm" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.bpm }}</DataGrid.Cell>
          <DataGrid.Cell column="durationSeconds" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ length(Number(row.cells.durationSeconds)) }}</DataGrid.Cell>
          <DataGrid.Cell column="plays" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ number.format(Number(row.cells.plays)) }}</DataGrid.Cell>
        </DataGrid.Body>
      </DataGrid.Root>
    </DataGrid.Provider>
  </div>
</template>

<style scoped>
.playlist {
  block-size: 24rem;
}
</style>
