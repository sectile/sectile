<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataGridComponents, useDataGrid } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataGrid>[0]>

const { resolve, initialView, query } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
}>()

const emit = defineEmits<{ queue: [trackID: string] }>()

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const grid = useDataGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
  defaultDetailExpansion: ['track-0002'],
})
const DataGrid = createDataGridComponents(grid)

// The page binds `<UITabularExpandAll :controller="grid" target="details" />` in its toolbar.
defineExpose({ grid })
</script>

<template>
  <div class="playlist" data-opus-tabular-scroll role="region" aria-label="곡 목록 스크롤 영역" tabindex="0">
    <DataGrid.Provider>
      <DataGrid.Root aria-label="곡 목록">
        <DataGrid.Header>
          <DataGrid.HeaderRow>
            <DataGrid.ColumnHeader column="title">곡명</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="artist">아티스트</DataGrid.ColumnHeader>
          </DataGrid.HeaderRow>
        </DataGrid.Header>
        <DataGrid.Body>
          <template #default="{ row }">
            <DataGrid.Cell column="title">
              <DataGrid.DetailDisclosure :aria-label="`${row.cells.title} 곡 정보`">
                <ChevronRight aria-hidden="true" />
              </DataGrid.DetailDisclosure>
              {{ row.cells.title }}
            </DataGrid.Cell>
            <DataGrid.Cell column="artist">{{ row.cells.artist }}</DataGrid.Cell>
          </template>
          <template #detail="{ row }">
            <div class="track-detail">
              <span>{{ row.cells.releasedOn }} 발매, 템포 {{ row.cells.bpm }}bpm</span>
              <UIButton size="sm" variant="outline" @click="emit('queue', row.id)">다음에 재생</UIButton>
            </div>
          </template>
        </DataGrid.Body>
      </DataGrid.Root>
    </DataGrid.Provider>
  </div>
</template>

<style scoped>
.playlist {
  block-size: 18rem;
}

.track-detail {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-sm) var(--opus-space-md);
}
</style>
