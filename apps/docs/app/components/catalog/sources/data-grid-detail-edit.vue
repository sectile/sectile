<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataGrid>[0]>

const { resolve, initialView, query, commit, defaultDetails = [] } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
  commit: (rowID: string, columnID: string, value: unknown) => Promise<void>
  defaultDetails?: readonly string[]
}>()

const message = defineModel<string>('message', { default: '템포를 고치면 아래 상세 영역도 같은 값을 보여 줍니다.' })

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const grid = useDataGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
  defaultDetailExpansion: defaultDetails,
  commitValue: async ({ changes }) => {
    message.value = '저장하는 중입니다.'
    for (const { cell, value } of changes) {
      await commit(cell.rowID, cell.columnID, value)
      message.value = `${value}bpm으로 저장했습니다.`
    }
    grid.reload()
  },
  onCommitError: (error: unknown) => { message.value = `저장하지 못했습니다. ${error instanceof Error ? error.message : ''}`.trim() },
})

const DataGrid = createDataGridComponents(grid)
</script>

<template>
  <div class="tracks" data-opus-tabular-scroll role="region" aria-label="곡 템포 상세 스크롤 영역" tabindex="0">
    <DataGrid.Provider>
      <DataGrid.Root aria-label="곡 템포">
        <DataGrid.Header>
          <DataGrid.HeaderRow>
            <DataGrid.ColumnHeader column="title">곡명</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="bpm" data-opus-tabular-align="end">템포</DataGrid.ColumnHeader>
          </DataGrid.HeaderRow>
        </DataGrid.Header>
        <DataGrid.Body>
          <template #default="{ row }">
            <DataGrid.Cell column="title">
              <DataGrid.DetailDisclosure :aria-label="`${row.cells.title} 상세`">
                <ChevronRight aria-hidden="true" />
              </DataGrid.DetailDisclosure>
              {{ row.cells.title }}
            </DataGrid.Cell>
            <DataGrid.Cell column="bpm" data-opus-tabular-align="end" data-opus-tabular-numeric>
              <UITabularNumberEditor column="bpm" integer :min="40" :max="220" :aria-label="`${row.cells.title} 템포`" />
              <UITabularEditTrigger
                :aria-label="`${row.cells.title} 템포 편집, 현재 ${row.cells.bpm}bpm`"
                @click="grid.dispatch({ type: 'begin-edit', cell: { rowID: row.id, columnID: 'bpm' } })">
                {{ row.cells.bpm }}bpm
              </UITabularEditTrigger>
            </DataGrid.Cell>
          </template>
          <template #detail="{ row }">
            <span>{{ row.cells.artist }}, {{ row.cells.genre }}, 템포 {{ row.cells.bpm }}bpm</span>
          </template>
        </DataGrid.Body>
      </DataGrid.Root>
    </DataGrid.Provider>
  </div>
</template>

<style scoped>
.tracks {
  block-size: 22rem;
}
</style>
