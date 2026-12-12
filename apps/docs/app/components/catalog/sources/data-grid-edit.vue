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
})

const Grid = createDataGridComponents(grid)

function editTitle(rowID: string) {
  grid.dispatch({ type: 'begin-edit', cell: { rowID, columnID: 'title' } })
}
</script>

<template>
  <div class="tracks" role="region" aria-label="곡명 편집 스크롤 영역" tabindex="0">
    <Grid.Provider>
      <Grid.Root aria-label="곡 목록">
        <Grid.Header>
          <Grid.HeaderRow>
            <Grid.ColumnHeader column="title">곡명</Grid.ColumnHeader>
            <Grid.ColumnHeader column="artist">아티스트</Grid.ColumnHeader>
          </Grid.HeaderRow>
        </Grid.Header>
        <Grid.Body v-slot="{ row }">
          <Grid.Cell column="title">
            <UITabularTextEditor column="title" required aria-label="새 곡명" />
            <UITabularEditTrigger :aria-label="`${row.cells.title} 곡명 편집`" @click="editTitle(row.id)">
              {{ row.cells.title }}
            </UITabularEditTrigger>
          </Grid.Cell>
          <Grid.Cell column="artist">{{ row.cells.artist }}</Grid.Cell>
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
