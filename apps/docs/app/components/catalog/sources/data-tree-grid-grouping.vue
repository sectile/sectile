<script lang="ts">
export const labels = { property: '숙소', roomType: '객실', region: '지역', propertyType: '숙소 유형', availableRooms: '잔여 객실' } as const
</script>

<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataTreeGridComponents, useDataTreeGrid } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataTreeGrid>[0]>

// The source groups and sums with Tabular's built-in policies; Opus only shows the result.
const { resolve, initialView, query, defaultExpansion = [] } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
  defaultExpansion?: readonly string[]
}>()

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const
const groupable: readonly string[] = ['region', 'propertyType', 'property']

const tree = useDataTreeGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
  defaultExpansion,
})

const DataTreeGrid = createDataTreeGridComponents(tree)

// The page binds `<UITabularGroupPath :groups :controller="tree" :labels />` in its toolbar.
defineExpose({ tree })
</script>

<template>
  <div class="grouping" role="region" aria-label="숙소 묶기 스크롤 영역" tabindex="0">
    <DataTreeGrid.Provider v-slot="{ query: current }">
      <DataTreeGrid.Root aria-label="숙소 재고">
        <DataTreeGrid.Header>
          <DataTreeGrid.HeaderRow>
            <DataTreeGrid.ColumnHeader
              v-for="id in (['property', 'roomType', 'region', 'propertyType', 'availableRooms'] as const)" :key="id" v-slot="{ columnState }" :column="id"
              :data-opus-tabular-align="id === 'availableRooms' ? 'end' : undefined"
            >
              <span class="grouping__heading">
                <span class="grouping__label">{{ labels[id] }}</span>
                <UITabularColumnMenu
                  :column="id" :label="labels[id]" :column-state="columnState" :controller="tree"
                  :groupable="groupable.includes(id)" :grouped="current.groups.some(group => group.columnID === id)"
                />
              </span>
            </DataTreeGrid.ColumnHeader>
          </DataTreeGrid.HeaderRow>
        </DataTreeGrid.Header>
        <DataTreeGrid.Body v-slot="{ row }">
          <DataTreeGrid.Cell column="property" data-opus-tree-column>
            <DataTreeGrid.RowDisclosure v-if="row.kind === 'group'" :aria-label="`${row.cells[current.groups[row.depth]?.columnID ?? 'property']} 펼치기 또는 접기`">
              <ChevronRight aria-hidden="true" />
            </DataTreeGrid.RowDisclosure>
            {{ row.kind === 'group' ? row.cells[current.groups[row.depth]?.columnID ?? 'property'] : row.cells.property }}
          </DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="roomType">{{ row.kind === 'group' ? '' : row.cells.roomType }}</DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="region">{{ row.kind === 'group' ? '' : row.cells.region }}</DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="propertyType">{{ row.kind === 'group' ? '' : row.cells.propertyType }}</DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="availableRooms" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.availableRooms }}실</DataTreeGrid.Cell>
        </DataTreeGrid.Body>
      </DataTreeGrid.Root>
    </DataTreeGrid.Provider>
  </div>
</template>

<style scoped>
.grouping {
  max-block-size: 24rem;
  overflow: auto;
}

.grouping__heading {
  display: inline-flex;
  align-items: center;
  gap: var(--opus-space-xs);
  min-inline-size: 0;
}

.grouping__label {
  min-inline-size: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
