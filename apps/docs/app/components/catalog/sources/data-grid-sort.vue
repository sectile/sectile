<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'
import { watchEffect } from 'vue'

type Options = NonNullable<Parameters<typeof useDataGrid>[0]>

const { resolve, initialView, query } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
}>()

// The sort rules in priority order, for the application to show.
const sort = defineModel<readonly { columnID: string; direction: 'ascending' | 'descending' }[]>('sort', { default: () => [] })

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const
const number = new Intl.NumberFormat('ko-KR')

const grid = useDataGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
})
const DataGrid = createDataGridComponents(grid)

watchEffect(() => {
  sort.value = grid.snapshot.value.tabular.state.query.sort.map(({ columnID, direction }) => ({ columnID, direction }))
})
</script>

<template>
  <div class="playlist" role="region" aria-label="곡 정렬 스크롤 영역" tabindex="0">
    <DataGrid.Provider>
      <DataGrid.Root aria-label="곡 정렬">
        <DataGrid.Header>
          <DataGrid.HeaderRow>
            <DataGrid.ColumnHeader column="title">
              곡명
              <DataGrid.SortTrigger column="title" aria-label="곡명 정렬" />
            </DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="artist">아티스트</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="plays" data-opus-tabular-align="end">
              재생 수
              <DataGrid.SortTrigger column="plays" aria-label="재생 수 정렬" />
            </DataGrid.ColumnHeader>
          </DataGrid.HeaderRow>
        </DataGrid.Header>
        <DataGrid.Body v-slot="{ row }">
          <DataGrid.Cell column="title">{{ row.cells.title }}</DataGrid.Cell>
          <DataGrid.Cell column="artist">{{ row.cells.artist }}</DataGrid.Cell>
          <DataGrid.Cell column="plays" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ number.format(Number(row.cells.plays)) }}</DataGrid.Cell>
        </DataGrid.Body>
      </DataGrid.Root>
    </DataGrid.Provider>
  </div>
</template>

<style scoped>
.playlist {
  max-block-size: 18rem;
  overflow: auto;
}
</style>
