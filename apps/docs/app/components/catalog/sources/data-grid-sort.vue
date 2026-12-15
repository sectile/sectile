<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'
import { watch, watchEffect } from 'vue'

type Options = NonNullable<Parameters<typeof useDataGrid>[0]>

const { resolve, initialView, query } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
}>()

// The sort rules in priority order, for the application to show.
const sort = defineModel<readonly { columnID: string; direction: 'ascending' | 'descending' }[]>('sort', { default: () => [] })

// The grid's load status, for the application to show while a sort is on its way or has failed.
const status = defineModel<ReturnType<typeof useDataGrid>['status']['value']>('status', { default: 'not-loaded' })

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const grid = useDataGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
})
const DataGrid = createDataGridComponents(grid)

watch(grid.status, value => { status.value = value }, { immediate: true })

watchEffect(() => {
  sort.value = grid.snapshot.value.tabular.state.query.sort.map(({ columnID, direction }) => ({ columnID, direction }))
})
</script>

<template>
  <div class="playlist" data-opus-tabular-scroll role="region" aria-label="곡 정렬 스크롤 영역" tabindex="0">
    <DataGrid.Provider>
      <DataGrid.Root aria-label="곡 정렬">
        <DataGrid.Header>
          <DataGrid.HeaderRow>
            <DataGrid.ColumnHeader column="title">곡명</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="genre">
              장르
              <DataGrid.SortTrigger column="genre" value-kind="text" aria-label="장르 정렬" />
            </DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="bpm" data-opus-tabular-align="end">
              템포
              <DataGrid.SortTrigger column="bpm" value-kind="number" aria-label="템포 정렬" />
            </DataGrid.ColumnHeader>
          </DataGrid.HeaderRow>
        </DataGrid.Header>
        <DataGrid.Body v-slot="{ row }">
          <DataGrid.Cell column="title">{{ row.cells.title }}</DataGrid.Cell>
          <DataGrid.Cell column="genre">{{ row.cells.genre }}</DataGrid.Cell>
          <DataGrid.Cell column="bpm" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.bpm }}</DataGrid.Cell>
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
