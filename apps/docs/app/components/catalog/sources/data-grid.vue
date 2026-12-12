<script setup lang="ts">
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataGrid>[0]>

const { resolve, initialView, query } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
}>()

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const grid = useDataGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
})
const Grid = createDataGridComponents(grid)

const columns = [
  { id: 'title', label: '곡명' }, { id: 'artist', label: '아티스트' }, { id: 'genre', label: '장르' },
  { id: 'bpm', label: '템포' }, { id: 'durationSeconds', label: '길이' }, { id: 'plays', label: '재생 수' },
] as const

const number = new Intl.NumberFormat('ko-KR')
const length = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
</script>

<template>
  <div class="playlist" role="region" aria-label="플레이리스트 스크롤 영역" tabindex="0">
    <Grid.Provider>
      <Grid.Root aria-label="이달의 플레이리스트">
        <Grid.Header>
          <Grid.HeaderRow>
            <Grid.ColumnHeader v-for="column in columns" :key="column.id" :column="column.id" :data-opus-tabular-align="column.id === 'plays' || column.id === 'bpm' ? 'end' : undefined">
              {{ column.label }}
              <Grid.SortTrigger :column="column.id" :aria-label="`${column.label} 정렬`" />
            </Grid.ColumnHeader>
          </Grid.HeaderRow>
        </Grid.Header>
        <Grid.Body v-slot="{ row }">
          <Grid.Cell column="title">{{ row.cells.title }}</Grid.Cell>
          <Grid.Cell column="artist">{{ row.cells.artist }}</Grid.Cell>
          <Grid.Cell column="genre">{{ row.cells.genre }}</Grid.Cell>
          <Grid.Cell column="bpm" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.bpm }}</Grid.Cell>
          <Grid.Cell column="durationSeconds" data-opus-tabular-numeric>{{ length(Number(row.cells.durationSeconds)) }}</Grid.Cell>
          <Grid.Cell column="plays" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ number.format(Number(row.cells.plays)) }}</Grid.Cell>
        </Grid.Body>
      </Grid.Root>
    </Grid.Provider>
  </div>
</template>

<style scoped>
.playlist {
  max-block-size: 24rem;
  overflow: auto;
}
</style>
