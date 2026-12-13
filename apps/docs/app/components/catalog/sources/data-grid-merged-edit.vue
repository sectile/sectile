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

const message = defineModel<string>('message', { default: '' })

// Each column name comes with the object particle that fits it.
const labels: Readonly<Record<string, string>> = { title: '곡명을', artist: '아티스트를' }
const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const grid = useDataGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
  // A track whose artist is not known yet lets its title use the artist column as well.
  spanPolicies: { colSpan: { wide: row => row.cells['artist'] === null ? 2 : 1 } },
  commitValue: async ({ changes }) => {
    message.value = '저장하는 중입니다.'
    for (const { cell, value } of changes) {
      await commit(cell.rowID, cell.columnID, value)
      message.value = `${labels[cell.columnID]} ${String(value)}(으)로 저장했습니다.`
    }
    grid.reload()
  },
  onCommitError: (error: unknown) => { message.value = `저장하지 못했습니다. ${error instanceof Error ? error.message : ''}`.trim() },
})
const DataGrid = createDataGridComponents(grid)

function edit(rowID: string, columnID: string) {
  grid.dispatch({ type: 'begin-edit', cell: { rowID, columnID } })
}
</script>

<template>
  <DataGrid.Provider>
    <DataGrid.Root aria-label="장르별 플레이리스트">
      <DataGrid.Header>
        <DataGrid.HeaderRow>
          <DataGrid.ColumnHeader column="genre">장르</DataGrid.ColumnHeader>
          <DataGrid.ColumnHeader column="title">곡명</DataGrid.ColumnHeader>
          <DataGrid.ColumnHeader column="artist">아티스트</DataGrid.ColumnHeader>
        </DataGrid.HeaderRow>
      </DataGrid.Header>
      <DataGrid.Body v-slot="{ row }">
        <!-- The genre column is not editable, so its merged cells have no editor. -->
        <DataGrid.Cell column="genre">{{ row.cells.genre }}</DataGrid.Cell>
        <!-- Editing a title that spans two columns changes the title column. -->
        <DataGrid.Cell column="title">
          <UITabularTextEditor column="title" required :aria-label="`${row.cells.title} 곡명`" />
          <UITabularEditTrigger :aria-label="`${row.cells.title} 곡명 편집`" @click="edit(row.id, 'title')">
            {{ row.cells.title }}
          </UITabularEditTrigger>
        </DataGrid.Cell>
        <DataGrid.Cell column="artist">
          <UITabularTextEditor column="artist" :aria-label="`${row.cells.title} 아티스트`" />
          <UITabularEditTrigger :aria-label="`${row.cells.title} 아티스트 편집`" @click="edit(row.id, 'artist')">
            {{ row.cells.artist ?? '' }}
          </UITabularEditTrigger>
        </DataGrid.Cell>
      </DataGrid.Body>
    </DataGrid.Root>
  </DataGrid.Provider>
</template>
