<script setup lang="ts">
import { Ellipsis } from '@lucide/vue'
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataGrid>[0]>

const { resolve, initialView, query } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
}>()

const actions = [
  { id: 'queue', parentID: null, label: '다음에 재생' },
  { id: 'save', parentID: null, label: '내 보관함에 담기' },
  { id: 'hide', parentID: null, label: '이 곡 숨기기', tone: 'danger' as const, separatorBefore: true },
]

// The application receives the row ID and the action; the grid holds no state for the menu.
const emit = defineEmits<{ action: [rowID: string, actionID: string] }>()

const number = new Intl.NumberFormat('ko-KR')
const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const grid = useDataGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
})
const DataGrid = createDataGridComponents(grid)
</script>

<template>
  <div class="playlist" data-opus-tabular-scroll role="region" aria-label="곡 목록 스크롤 영역" tabindex="0">
    <DataGrid.Provider>
      <DataGrid.Root aria-label="곡 목록">
        <DataGrid.Header>
          <DataGrid.HeaderRow>
            <DataGrid.ColumnHeader column="title">곡명</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="artist">아티스트</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="plays" data-opus-tabular-align="end">재생 수</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="actions" data-opus-tabular-align="end">작업</DataGrid.ColumnHeader>
          </DataGrid.HeaderRow>
        </DataGrid.Header>
        <DataGrid.Body v-slot="{ row }">
          <DataGrid.Cell column="title">{{ row.cells.title }}</DataGrid.Cell>
          <DataGrid.Cell column="artist">{{ row.cells.artist }}</DataGrid.Cell>
          <DataGrid.Cell column="plays" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ number.format(Number(row.cells.plays)) }}회</DataGrid.Cell>
          <DataGrid.Cell column="actions" data-opus-tabular-align="end">
            <UIMenuButton :items="actions" @invoke="id => emit('action', row.id, id)">
              <template #trigger>
                <UIIconButton size="sm" variant="ghost" :icon="Ellipsis" :label="`${row.cells.title} 작업`" />
              </template>
            </UIMenuButton>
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
