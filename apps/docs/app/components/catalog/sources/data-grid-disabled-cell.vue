<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'
import { watchEffect } from 'vue'

type Options = NonNullable<Parameters<typeof useDataGrid>[0]>

// `counting` holds the rows whose plays are still being counted.
const { resolve, initialView, query, counting } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
  counting: ReadonlySet<string>
}>()

// The cell the cursor is on, or null while no cell is current.
const cell = defineModel<{ rowID: string; columnID: string } | null>('cell', { default: null })

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const
const number = new Intl.NumberFormat('ko-KR')

const grid = useDataGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
  // The arrow keys skip a cell that is being counted.
  isCellDisabled: address => address.columnID === 'plays' && counting.has(address.rowID),
})
const DataGrid = createDataGridComponents(grid)

watchEffect(() => {
  const current = grid.snapshot.value.cursor.current
  cell.value = current && 'columnID' in current ? { rowID: current.rowID, columnID: current.columnID } : null
})
</script>

<template>
  <div class="playlist" data-opus-tabular-scroll role="region" aria-label="곡 목록 스크롤 영역" tabindex="0">
    <DataGrid.Provider>
      <DataGrid.Root aria-label="집계 중인 재생 수">
        <DataGrid.Header>
          <DataGrid.HeaderRow>
            <DataGrid.ColumnHeader column="title">곡명</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="artist">아티스트</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="releasedOn">발매일</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="plays" data-opus-tabular-align="end">재생 수</DataGrid.ColumnHeader>
          </DataGrid.HeaderRow>
        </DataGrid.Header>
        <DataGrid.Body v-slot="{ row }">
          <DataGrid.Cell column="title">{{ row.cells.title }}</DataGrid.Cell>
          <DataGrid.Cell column="artist">{{ row.cells.artist }}</DataGrid.Cell>
          <DataGrid.Cell column="releasedOn">{{ row.cells.releasedOn }}</DataGrid.Cell>
          <DataGrid.Cell column="plays" :disabled="counting.has(row.id)" data-opus-tabular-align="end" data-opus-tabular-numeric>
            {{ counting.has(row.id) ? '집계 중' : `${number.format(Number(row.cells.plays))}회` }}
          </DataGrid.Cell>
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
