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
    for (const { cell, value } of changes) {
      await commit(cell.rowID, cell.columnID, value)
      message.value = `${value}bpm으로 저장했습니다.`
    }
    grid.reload()
  },
})

const Grid = createDataGridComponents(grid)
</script>

<template>
  <div class="tracks" role="region" aria-label="곡 템포 상세 스크롤 영역" tabindex="0">
    <Grid.Provider>
      <Grid.Root aria-label="곡 템포">
        <Grid.Header>
          <Grid.HeaderRow>
            <Grid.ColumnHeader column="title">곡명</Grid.ColumnHeader>
            <Grid.ColumnHeader column="bpm" data-opus-tabular-align="end">템포</Grid.ColumnHeader>
          </Grid.HeaderRow>
        </Grid.Header>
        <Grid.Body>
          <template #default="{ row }">
            <Grid.Cell column="title">
              <Grid.DetailDisclosure :aria-label="`${row.cells.title} 상세`">
                <ChevronRight aria-hidden="true" />
              </Grid.DetailDisclosure>
              {{ row.cells.title }}
            </Grid.Cell>
            <Grid.Cell column="bpm" data-opus-tabular-align="end" data-opus-tabular-numeric>
              <UITabularNumberEditor column="bpm" integer :min="40" :max="220" :aria-label="`${row.cells.title} 템포`" />
              <UITabularEditTrigger
                :aria-label="`${row.cells.title} 템포 편집, 현재 ${row.cells.bpm}bpm`"
                @click="grid.dispatch({ type: 'begin-edit', cell: { rowID: row.id, columnID: 'bpm' } })">
                {{ row.cells.bpm }}bpm
              </UITabularEditTrigger>
            </Grid.Cell>
          </template>
          <template #detail="{ row }">
            <span>{{ row.cells.artist }}, {{ row.cells.genre }}, 템포 {{ row.cells.bpm }}bpm</span>
          </template>
        </Grid.Body>
      </Grid.Root>
    </Grid.Provider>
  </div>
</template>

<style scoped>
.tracks {
  max-block-size: 22rem;
  overflow: auto;
}
</style>
