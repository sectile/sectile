<script lang="ts">
// The columns a person can show or hide, in the order the visibility list offers them.
export const columns = [
  { id: 'title', label: '곡명' },
  { id: 'artist', label: '아티스트' },
  { id: 'genre', label: '장르' },
  { id: 'bpm', label: '템포' },
  { id: 'durationSeconds', label: '길이' },
  { id: 'releasedOn', label: '발매일' },
  { id: 'plays', label: '재생 수' },
] as const
</script>

<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

type Options = NonNullable<Parameters<typeof useDataGrid>[0]>

// The schema sizes the columns: `size`, `minSize`, `maxSize`, `grow` and `initialPin` are declared there.
const { resolve, initialView, query } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
}>()

// The visible columns in display order, for the application to show.
const order = defineModel<readonly string[]>('order', { default: () => [] })

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const grid = useDataGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
})
const DataGrid = createDataGridComponents(grid)

const labels = Object.fromEntries(columns.map(({ id, label }) => [id, label])) as Record<string, string>
const numeric = new Set(['bpm', 'durationSeconds', 'plays'])
const number = new Intl.NumberFormat('ko-KR')
const length = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

const shown = computed(() => {
  void grid.snapshot.value
  const { start, center, end } = grid.getProjection().columns
  return [...start, ...center, ...end]
})
watchEffect(() => { order.value = shown.value })

// The page binds `<UITabularColumnVisibility :controller="grid" :columns />` in its toolbar.
defineExpose({ grid })
</script>

<template>
  <div class="playlist" data-opus-tabular-scroll role="region" aria-label="곡 열 구성 스크롤 영역" tabindex="0">
    <DataGrid.Provider>
      <DataGrid.Root aria-label="곡 열 구성" v-slot="{ columns: visible }">
        <DataGrid.Header>
          <DataGrid.HeaderRow>
            <DataGrid.ColumnHeader v-for="id in visible" :key="id" :column="id" reorderable :data-opus-tabular-align="numeric.has(id) ? 'end' : undefined">
              {{ labels[id] }}
              <DataGrid.ColumnResizeHandle v-if="id !== 'title'" :column="id" :aria-label="`${labels[id]} 열 너비 조절`" />
            </DataGrid.ColumnHeader>
          </DataGrid.HeaderRow>
        </DataGrid.Header>
        <DataGrid.Body v-slot="{ row }">
          <DataGrid.Cell v-for="id in visible" :key="id" :column="id"
            :data-opus-tabular-align="numeric.has(id) ? 'end' : undefined" :data-opus-tabular-numeric="numeric.has(id) ? '' : undefined"
          >
            <template v-if="id === 'durationSeconds'">{{ length(Number(row.cells[id])) }}</template>
            <template v-else-if="id === 'plays'">{{ number.format(Number(row.cells[id])) }}</template>
            <template v-else>{{ row.cells[id] }}</template>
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
