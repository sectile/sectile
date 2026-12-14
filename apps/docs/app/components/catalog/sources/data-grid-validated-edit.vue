<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataGrid>[0]>

const { resolve, initialView, query, commit, blur = 'keep' } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
  commit: (rowID: string, columnID: string, value: unknown) => Promise<void>
  /** What happens to an open editor when focus leaves it: confirm, drop or keep it. */
  blur?: 'commit' | 'cancel' | 'keep'
}>()

const message = defineModel<string>('message', { default: '템포 옆 편집 버튼을 누르세요.' })

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const grid = useDataGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
  commitValue: async ({ changes }) => {
    message.value = '저장하는 중입니다.'
    for (const { cell, value } of changes) {
      await commit(cell.rowID, cell.columnID, value)
      message.value = `${value}bpm으로 저장했습니다.`
    }
    grid.reload()
  },
  // A rejected save leaves the old value in the cell; the message tells why.
  onCommitError: (error: unknown) => { message.value = `저장하지 못했습니다. ${error instanceof Error ? error.message : ''}`.trim() },
})

const DataGrid = createDataGridComponents(grid)

function editTempo(rowID: string) {
  grid.dispatch({ type: 'begin-edit', cell: { rowID, columnID: 'bpm' } })
}
</script>

<template>
  <div class="tracks" data-opus-tabular-scroll role="region" aria-label="템포 편집 스크롤 영역" tabindex="0">
    <DataGrid.Provider>
      <DataGrid.Root aria-label="곡 템포">
        <DataGrid.Header>
          <DataGrid.HeaderRow>
            <DataGrid.ColumnHeader column="title">곡명</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="bpm" data-opus-tabular-align="end">템포</DataGrid.ColumnHeader>
          </DataGrid.HeaderRow>
        </DataGrid.Header>
        <DataGrid.Body v-slot="{ row }">
          <DataGrid.Cell column="title">{{ row.cells.title }}</DataGrid.Cell>
          <DataGrid.Cell column="bpm" data-opus-tabular-align="end" data-opus-tabular-numeric>
            <!-- A value that is not a whole number from 40 to 220 is not committed; the reason shows under the input. -->
            <UITabularNumberEditor column="bpm" integer :min="40" :max="220" :step="1" :blur :aria-label="`${row.cells.title} 템포`" />
            <UITabularEditTrigger :aria-label="`${row.cells.title} 템포 편집, 현재 ${row.cells.bpm}bpm`" @click="editTempo(row.id)">
              {{ row.cells.bpm }}bpm
            </UITabularEditTrigger>
          </DataGrid.Cell>
        </DataGrid.Body>
      </DataGrid.Root>
    </DataGrid.Provider>
  </div>
</template>

<style scoped>
.tracks {
  block-size: 20rem;
}
</style>
