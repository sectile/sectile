<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataGrid>[0]>

const { resolve, initialView, query, commit, genres } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
  commit: (rowID: string, columnID: string, value: unknown) => Promise<void>
  genres: readonly string[]
}>()

const message = defineModel<string>('message', { default: '셀의 편집 버튼을 눌러 값을 바꿔 보세요.' })

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const
// Each column name comes with the object particle that fits it.
const labels: Readonly<Record<string, string>> = { genre: '장르를', releasedOn: '발매일을', featured: '홈 노출을' }

const grid = useDataGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
  commitValue: async ({ changes }) => {
    message.value = '저장하는 중입니다.'
    for (const { cell, value } of changes) {
      await commit(cell.rowID, cell.columnID, value)
      const label = labels[cell.columnID] ?? `${cell.columnID} 열을`
      message.value = typeof value === 'boolean' ? `${label} ${value ? '켜서' : '꺼서'} 저장했습니다.` : `${label} ${String(value)}(으)로 저장했습니다.`
    }
    grid.reload()
  },
  onCommitError: (error: unknown) => { message.value = `저장하지 못했습니다. ${error instanceof Error ? error.message : ''}`.trim() },
})

const DataGrid = createDataGridComponents(grid)

const options = genres.map(genre => ({ value: genre, label: genre }))

function edit(rowID: string, columnID: string) {
  grid.dispatch({ type: 'begin-edit', cell: { rowID, columnID } })
}
</script>

<template>
  <div class="tracks" data-opus-tabular-scroll role="region" aria-label="곡 정보 편집 스크롤 영역" tabindex="0">
    <DataGrid.Provider>
      <DataGrid.Root aria-label="곡 정보">
        <DataGrid.Header>
          <DataGrid.HeaderRow>
            <DataGrid.ColumnHeader column="title">곡명</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="genre">장르</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="releasedOn">발매일</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="featured">홈 노출</DataGrid.ColumnHeader>
          </DataGrid.HeaderRow>
        </DataGrid.Header>
        <DataGrid.Body v-slot="{ row }">
          <DataGrid.Cell column="title">{{ row.cells.title }}</DataGrid.Cell>
          <DataGrid.Cell column="genre">
            <!-- Picking an option commits at once. -->
            <UITabularSelectEditor column="genre" :options :aria-label="`${row.cells.title} 장르`" />
            <UITabularEditTrigger :aria-label="`${row.cells.title} 장르 편집`" @click="edit(row.id, 'genre')">{{ row.cells.genre }}</UITabularEditTrigger>
          </DataGrid.Cell>
          <DataGrid.Cell column="releasedOn">
            <UITabularDateEditor column="releasedOn" :aria-label="`${row.cells.title} 발매일`" />
            <UITabularEditTrigger :aria-label="`${row.cells.title} 발매일 편집`" @click="edit(row.id, 'releasedOn')">{{ row.cells.releasedOn }}</UITabularEditTrigger>
          </DataGrid.Cell>
          <DataGrid.Cell column="featured">
            <UITabularCheckboxEditor column="featured" :aria-label="`${row.cells.title} 홈 노출`" />
            <UITabularEditTrigger :aria-label="`${row.cells.title} 홈 노출 편집`" @click="edit(row.id, 'featured')">{{ row.cells.featured ? '노출 중' : '노출 안 함' }}</UITabularEditTrigger>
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
