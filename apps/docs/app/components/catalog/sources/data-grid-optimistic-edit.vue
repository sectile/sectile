<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataGrid>[0]>

// The `bpm` column in the source's schema is `commit: 'optimistic'`, so it shows a new value while the save runs.
const { resolve, initialView, query, commit } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
  commit: (rowID: string, columnID: string, value: unknown) => Promise<void>
}>()

const message = defineModel<string>('message', { default: '템포를 고쳐 보세요. 220을 넘는 값은 서버가 거절합니다.' })

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const grid = useDataGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
  commitValue: async ({ changes }) => {
    message.value = '저장하는 중입니다.'
    try {
      for (const { cell, value } of changes) await commit(cell.rowID, cell.columnID, value)
    } catch (error) {
      message.value = '서버가 거절해 이전 값으로 돌아갔습니다.'
      throw error
    }
    message.value = `${changes.map(({ value }) => value).join(', ')}bpm으로 저장했습니다.`
    grid.reload()
  },
  onCommitError: () => {},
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
          <DataGrid.Cell v-slot="{ cellState, cellError, errorID }" column="bpm" data-opus-tabular-align="end" data-opus-tabular-numeric>
            <UITabularNumberEditor column="bpm" integer :min="0" :aria-label="`${row.cells.title} 템포`" />
            <UITabularEditTrigger :error="cellError" :error-id="errorID" :aria-label="`${row.cells.title} 템포 편집, 현재 ${row.cells.bpm}bpm`" @click="editTempo(row.id)">
              {{ row.cells.bpm }}bpm{{ cellState === 'saving' ? ' (저장 중)' : '' }}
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
