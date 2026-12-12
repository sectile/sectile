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
const labels: Readonly<Record<string, string>> = { genre: '장르', releasedOn: '발매일', featured: '홈 노출' }

const grid = useDataGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
  commitValue: async ({ changes }) => {
    for (const { cell, value } of changes) {
      await commit(cell.rowID, cell.columnID, value)
      const label = labels[cell.columnID] ?? cell.columnID
      message.value = typeof value === 'boolean' ? `${label}을(를) ${value ? '켜서' : '꺼서'} 저장했습니다.` : `${label}을(를) ${String(value)}(으)로 저장했습니다.`
    }
    grid.reload()
  },
})

const Grid = createDataGridComponents(grid)

const options = genres.map(genre => ({ value: genre, label: genre }))

function edit(rowID: string, columnID: string) {
  grid.dispatch({ type: 'begin-edit', cell: { rowID, columnID } })
}
</script>

<template>
  <div class="tracks" role="region" aria-label="곡 정보 편집 스크롤 영역" tabindex="0">
    <Grid.Provider>
      <Grid.Root aria-label="곡 정보">
        <Grid.Header>
          <Grid.HeaderRow>
            <Grid.ColumnHeader column="title">곡명</Grid.ColumnHeader>
            <Grid.ColumnHeader column="genre">장르</Grid.ColumnHeader>
            <Grid.ColumnHeader column="releasedOn">발매일</Grid.ColumnHeader>
            <Grid.ColumnHeader column="featured">홈 노출</Grid.ColumnHeader>
          </Grid.HeaderRow>
        </Grid.Header>
        <Grid.Body v-slot="{ row }">
          <Grid.Cell column="title">{{ row.cells.title }}</Grid.Cell>
          <Grid.Cell column="genre">
            <!-- Picking an option commits at once. -->
            <UITabularSelectEditor column="genre" :options :aria-label="`${row.cells.title} 장르`" />
            <UITabularEditTrigger :aria-label="`${row.cells.title} 장르 편집`" @click="edit(row.id, 'genre')">{{ row.cells.genre }}</UITabularEditTrigger>
          </Grid.Cell>
          <Grid.Cell column="releasedOn">
            <UITabularDateEditor column="releasedOn" :aria-label="`${row.cells.title} 발매일`" />
            <UITabularEditTrigger :aria-label="`${row.cells.title} 발매일 편집`" @click="edit(row.id, 'releasedOn')">{{ row.cells.releasedOn }}</UITabularEditTrigger>
          </Grid.Cell>
          <Grid.Cell column="featured">
            <UITabularCheckboxEditor column="featured" :aria-label="`${row.cells.title} 홈 노출`" />
            <UITabularEditTrigger :aria-label="`${row.cells.title} 홈 노출 편집`" @click="edit(row.id, 'featured')">{{ row.cells.featured ? '노출 중' : '노출 안 함' }}</UITabularEditTrigger>
          </Grid.Cell>
        </Grid.Body>
      </Grid.Root>
    </Grid.Provider>
  </div>
</template>

<style scoped>
.tracks {
  max-block-size: 20rem;
  overflow: auto;
}
</style>
