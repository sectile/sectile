<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataGrid>[0]>

// `commit` saves one new value on the service and resolves once the service has it.
const { resolve, initialView, query, commit } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
  commit: (rowID: string, columnID: string, value: unknown) => Promise<void>
}>()

const message = defineModel<string>('message', { default: '곡명을 눌러 고쳐 보세요.' })

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const grid = useDataGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
  // The cell keeps its old value and shows that it is saving until this resolves.
  commitValue: async ({ changes }) => {
    message.value = '저장하는 중입니다.'
    for (const { cell, value } of changes) await commit(cell.rowID, cell.columnID, value)
    message.value = `${changes.map(({ value }) => value).join(', ')}(으)로 저장했습니다.`
    grid.reload()
  },
  // A rejected save leaves the old value in the cell; the message tells why.
  onCommitError: (error: unknown) => { message.value = `저장하지 못했습니다. ${error instanceof Error ? error.message : ''}`.trim() },
})

const DataGrid = createDataGridComponents(grid)

function editTitle(rowID: string) {
  grid.dispatch({ type: 'begin-edit', cell: { rowID, columnID: 'title' } })
}
</script>

<template>
  <div class="tracks" data-opus-tabular-scroll role="region" aria-label="곡명 편집 스크롤 영역" tabindex="0">
    <DataGrid.Provider>
      <DataGrid.Root aria-label="곡 목록">
        <DataGrid.Header>
          <DataGrid.HeaderRow>
            <DataGrid.ColumnHeader column="title">곡명</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="artist">아티스트</DataGrid.ColumnHeader>
          </DataGrid.HeaderRow>
        </DataGrid.Header>
        <DataGrid.Body v-slot="{ row }">
          <DataGrid.Cell column="title">
            <UITabularTextEditor column="title" required aria-label="새 곡명" />
            <UITabularEditTrigger :aria-label="`${row.cells.title} 곡명 편집`" @click="editTitle(row.id)">
              {{ row.cells.title }}
            </UITabularEditTrigger>
          </DataGrid.Cell>
          <DataGrid.Cell column="artist">{{ row.cells.artist }}</DataGrid.Cell>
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
