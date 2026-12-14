<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'
import { computed, nextTick, useTemplateRef, watchEffect } from 'vue'

type Options = NonNullable<Parameters<typeof useDataGrid>[0]>

// With `wrap`, an arrow key at either end of a row continues at the other end of the same row.
const { resolve, initialView, query, wrap = true } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
  wrap?: boolean
}>()

const columnID = defineModel<string>('columnId')

const columns = ['title', 'artist', 'genre', 'bpm', 'plays'] as const
const labels = { title: '곡명', artist: '아티스트', genre: '장르', bpm: '템포', plays: '재생 수' } as const
const number = new Intl.NumberFormat('ko-KR')

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const grid = useDataGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
})
const DataGrid = createDataGridComponents(grid)

const region = useTemplateRef<HTMLElement>('region')

const cursor = computed(() => {
  const current = grid.snapshot.value.cursor.current
  return current && 'columnID' in current ? current : null
})

watchEffect(() => { columnID.value = cursor.value?.columnID })

// The grid's own arrow keys stop at the ends of a row. At an end, the application asks the controller to wrap instead.
function wrapAtRowEnd(event: KeyboardEvent) {
  if (!wrap || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  const left = event.key === 'ArrowLeft'
  if (cursor.value?.columnID !== (left ? columns[0] : columns.at(-1))) return
  event.preventDefault()
  event.stopPropagation()
  grid.dispatch({ type: 'move-cell', direction: left ? 'left' : 'right', boundary: 'wrap-axis' })
  // The controller moved the cursor; the keyboard focus follows it to the new current cell.
  void nextTick(() => {
    const current = cursor.value
    if (current === null) return
    region.value?.querySelector<HTMLElement>(`[role="gridcell"][data-row-id="${CSS.escape(current.rowID)}"][data-column-id="${CSS.escape(current.columnID)}"]`)?.focus()
  })
}
</script>

<template>
  <div ref="region" class="playlist" data-opus-tabular-scroll role="region" aria-label="곡 목록 스크롤 영역" tabindex="0" @keydown.capture="wrapAtRowEnd">
    <DataGrid.Provider>
      <DataGrid.Root aria-label="곡 목록">
        <DataGrid.Header>
          <DataGrid.HeaderRow>
            <DataGrid.ColumnHeader v-for="column in columns" :key="column" :column :data-opus-tabular-align="column === 'bpm' || column === 'plays' ? 'end' : undefined">
              {{ labels[column] }}
            </DataGrid.ColumnHeader>
          </DataGrid.HeaderRow>
        </DataGrid.Header>
        <DataGrid.Body v-slot="{ row }">
          <DataGrid.Cell v-for="column in columns" :key="column" :column
            :data-opus-tabular-align="column === 'bpm' || column === 'plays' ? 'end' : undefined"
            :data-opus-tabular-numeric="column === 'bpm' || column === 'plays' ? '' : undefined"
          >
            {{ column === 'plays' ? `${number.format(Number(row.cells.plays))}회` : row.cells[column] }}
          </DataGrid.Cell>
        </DataGrid.Body>
      </DataGrid.Root>
    </DataGrid.Provider>
  </div>
</template>

<style scoped>
.playlist {
  block-size: 18rem;
}
</style>
