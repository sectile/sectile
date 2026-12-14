<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'
import { watchEffect } from 'vue'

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

watchEffect(() => {
  const current = grid.snapshot.value.cursor.current
  cell.value = current && 'columnID' in current ? { rowID: current.rowID, columnID: current.columnID } : null
})
</script>

<template>
  <!-- In a right to left host the first column sits at the right and ← moves to the next column. -->
  <UIHostProvider direction="rtl">
    <div class="playlist" dir="rtl" data-opus-tabular-scroll role="region" aria-label="곡 목록 스크롤 영역" tabindex="0">
      <DataGrid.Provider>
        <DataGrid.Root aria-label="오른쪽에서 왼쪽으로 표시한 곡 목록">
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
  </UIHostProvider>
</template>

<style scoped>
.playlist {
  block-size: 16rem;
}
</style>
