<script setup lang="ts">
import { createDataGridComponents, useDataGrid, type TabularRowSelection } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

type Options = NonNullable<Parameters<typeof useDataGrid>[0]>

const { resolve, initialView, query } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
}>()

// The cell the cursor is on and the rows that are selected, for the application to show.
const cell = defineModel<{ rowID: string; columnID: string } | null>('cell', { default: null })
const selection = defineModel<TabularRowSelection>('selection')

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const grid = useDataGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
})
const DataGrid = createDataGridComponents(grid)

const state = computed(() => grid.snapshot.value.tabular.state)

watchEffect(() => {
  const current = grid.snapshot.value.cursor.current
  cell.value = current && 'columnID' in current ? { rowID: current.rowID, columnID: current.columnID } : null
  selection.value = state.value.rowSelection
})
</script>

<template>
  <div class="playlist" data-opus-tabular-scroll role="region" aria-label="수록곡 스크롤 영역" tabindex="0">
    <DataGrid.Provider>
      <DataGrid.Root aria-label="수록곡 목록">
        <DataGrid.Header>
          <DataGrid.HeaderRow>
            <DataGrid.ColumnHeader column="title">곡명</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="artist">아티스트</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="genre">장르</DataGrid.ColumnHeader>
          </DataGrid.HeaderRow>
        </DataGrid.Header>
        <DataGrid.Body v-slot="{ row }">
          <DataGrid.Cell column="title">{{ row.cells.title }}</DataGrid.Cell>
          <DataGrid.Cell column="artist">{{ row.cells.artist }}</DataGrid.Cell>
          <DataGrid.Cell column="genre">{{ row.cells.genre }}</DataGrid.Cell>
        </DataGrid.Body>
      </DataGrid.Root>
    </DataGrid.Provider>
  </div>
</template>

<style scoped>
.playlist {
  max-block-size: 16rem;
}
</style>
