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
    message.value = summary
    grid.reload()
  },
})
const DataGrid = createDataGridComponents(grid)

// What the paste wrote, told once the service has saved it.
let summary = ''

const clipboard = {
  onPaste: ({ changed, skipped, clipped }: { changed: number; skipped: number; clipped: number }) => {
    summary = `${changed}칸을 붙여 넣었습니다. 쓸 수 없는 칸 ${skipped}개, 범위를 벗어난 칸 ${clipped}개는 건너뛰었습니다.`
    message.value = changed > 0 ? '저장하는 중입니다.' : summary
  },
  onError: () => { message.value = '붙여 넣지 못했습니다.' },
}
</script>

<template>
  <div class="tracks" data-opus-tabular-scroll role="region" aria-label="곡 목록 스크롤 영역" tabindex="0">
    <DataGrid.Provider>
      <DataGrid.Root aria-label="붙여 넣을 수 있는 곡 목록" :clipboard>
        <DataGrid.Header>
          <DataGrid.HeaderRow>
            <DataGrid.ColumnHeader column="title">곡명</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="bpm" data-opus-tabular-align="end">템포</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="durationSeconds" data-opus-tabular-align="end">길이(초)</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="plays" data-opus-tabular-align="end">재생 수</DataGrid.ColumnHeader>
          </DataGrid.HeaderRow>
        </DataGrid.Header>
        <DataGrid.Body v-slot="{ row }">
          <DataGrid.Cell column="title">{{ row.cells.title }}</DataGrid.Cell>
          <DataGrid.Cell column="bpm" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.bpm }}</DataGrid.Cell>
          <DataGrid.Cell column="durationSeconds" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.durationSeconds }}</DataGrid.Cell>
          <!-- The plays column is not editable, so a paste skips it. -->
          <DataGrid.Cell column="plays" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.plays }}</DataGrid.Cell>
        </DataGrid.Body>
      </DataGrid.Root>
    </DataGrid.Provider>
  </div>
</template>

<style scoped>
.tracks {
  block-size: 18rem;
}
</style>
