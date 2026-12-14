<script setup lang="ts">
import { createDataGridComponents, useDataGrid, useDataGridContext } from '@sectile/opus'
import { defineComponent, watchEffect } from 'vue'

type Options = NonNullable<Parameters<typeof useDataGrid>[0]>

const { resolve, initialView, query } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
}>()

// The cell the cursor is on, or null while no cell is current.
const cell = defineModel<{ rowID: string; columnID: string } | null>('cell', { default: null })

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const grid = useDataGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
})
const DataGrid = createDataGridComponents(grid)

// A part inside the Provider reads the cursor from the grid's context. The cursor is a cell or a detail row;
// only a cell address carries a column, so narrow it with `in`.
const CursorReporter = defineComponent({
  setup() {
    const { snapshot } = useDataGridContext()
    watchEffect(() => {
      const current = snapshot.value.cursor.current
      cell.value = current && 'columnID' in current ? { rowID: current.rowID, columnID: current.columnID } : null
    })
    return () => null
  },
})
</script>

<template>
  <div class="playlist" data-opus-tabular-scroll role="region" aria-label="곡 목록 스크롤 영역" tabindex="0">
    <DataGrid.Provider>
      <DataGrid.Root aria-label="현재 셀 관찰">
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
      <CursorReporter />
    </DataGrid.Provider>
  </div>
</template>

<style scoped>
.playlist {
  block-size: 18rem;
}
</style>
