<script setup lang="ts">
import { createDataGridComponents, useDataGrid, type TabularRowSelection } from '@sectile/opus'
import { watchEffect } from 'vue'

type Options = NonNullable<Parameters<typeof useDataGrid>[0]>

const { resolve, initialView, query } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
}>()

// The rows that are selected: listed one by one, or every matching row except the ones listed.
const selection = defineModel<TabularRowSelection>('selection')

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const grid = useDataGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
})
const DataGrid = createDataGridComponents(grid)

watchEffect(() => { selection.value = grid.snapshot.value.tabular.state.rowSelection })
</script>

<template>
  <div class="playlist" data-opus-tabular-scroll role="region" aria-label="곡 선택 스크롤 영역" tabindex="0">
    <DataGrid.Provider>
      <DataGrid.Root aria-label="곡 선택">
        <DataGrid.Header>
          <DataGrid.HeaderRow>
            <DataGrid.ColumnHeader column="selected">
              <DataGrid.BulkSelectionControl :target="{ kind: 'all-matching' }" aria-label="모든 곡 선택" />
            </DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="title">
              곡명
              <DataGrid.SortTrigger column="title" aria-label="곡명 정렬" />
            </DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="artist">아티스트</DataGrid.ColumnHeader>
          </DataGrid.HeaderRow>
        </DataGrid.Header>
        <DataGrid.Body v-slot="{ row }">
          <DataGrid.Cell column="selected">
            <DataGrid.RowSelectionControl name="track" :value="row.id" :aria-label="`${row.cells.title} 선택`" />
          </DataGrid.Cell>
          <DataGrid.Cell column="title">{{ row.cells.title }}</DataGrid.Cell>
          <DataGrid.Cell column="artist">{{ row.cells.artist }}</DataGrid.Cell>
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
