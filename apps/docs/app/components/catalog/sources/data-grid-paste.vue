<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataGrid>[0]>

// `commit` saves every changed value in one request and resolves once the service has them.
const { resolve, initialView, query, commit } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
  commit: (changes: readonly { rowID: string; columnID: string; value: unknown }[]) => Promise<void>
}>()

const message = defineModel<string>('message', { default: '' })

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const grid = useDataGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
  cellSelection: true,
  // A paste arrives as one request holding every cell it writes.
  commitValue: async ({ changes }) => {
    try {
      await commit(changes.map(({ cell, value }) => ({ rowID: cell.rowID, columnID: cell.columnID, value })))
    } catch (error) {
      message.value = '서버가 거절해 붙여 넣은 값을 하나도 저장하지 못했습니다.'
      throw error
    }
    grid.reload()
  },
})
const Grid = createDataGridComponents(grid)

const clipboard = {
  onPaste: ({ changed, skipped, clipped }: { changed: number; skipped: number; clipped: number }) => {
    message.value = `${changed}칸을 붙여 넣었습니다. 쓸 수 없는 칸 ${skipped}개, 범위를 벗어난 칸 ${clipped}개는 건너뛰었습니다.`
  },
  onError: () => { message.value = '붙여 넣지 못했습니다.' },
}
</script>

<template>
  <div class="tracks" role="region" aria-label="곡 목록 스크롤 영역" tabindex="0">
    <Grid.Provider>
      <Grid.Root aria-label="붙여 넣을 수 있는 곡 목록" :clipboard>
        <Grid.Header>
          <Grid.HeaderRow>
            <Grid.ColumnHeader column="title">곡명</Grid.ColumnHeader>
            <Grid.ColumnHeader column="bpm" data-opus-tabular-align="end">템포</Grid.ColumnHeader>
            <Grid.ColumnHeader column="durationSeconds" data-opus-tabular-align="end">길이(초)</Grid.ColumnHeader>
          </Grid.HeaderRow>
        </Grid.Header>
        <Grid.Body v-slot="{ row }">
          <Grid.Cell column="title">{{ row.cells.title }}</Grid.Cell>
          <Grid.Cell column="bpm" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.bpm }}</Grid.Cell>
          <Grid.Cell column="durationSeconds" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.durationSeconds }}</Grid.Cell>
        </Grid.Body>
      </Grid.Root>
    </Grid.Provider>
  </div>
</template>

<style scoped>
.tracks {
  max-block-size: 18rem;
  overflow: auto;
}
</style>
