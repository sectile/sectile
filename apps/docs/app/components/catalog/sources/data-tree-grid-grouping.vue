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

const Tree = createDataTreeGridComponents(tree)
</script>

<template>
  <div class="grouping" role="region" aria-label="숙소 묶기 스크롤 영역" tabindex="0">
    <Tree.Provider v-slot="{ query: current }">
      <UITabularGroupPath :groups="current.groups" :controller="tree" :labels="labels" />
      <Tree.Root aria-label="숙소 재고">
        <Tree.Header>
          <Tree.HeaderRow>
            <Tree.ColumnHeader
              v-for="id in (['property', 'roomType', 'region', 'propertyType', 'availableRooms'] as const)" :key="id" v-slot="{ columnState }" :column="id"
              :data-opus-tabular-align="id === 'availableRooms' ? 'end' : undefined"
            >
              <span class="grouping__heading">
                {{ labels[id] }}
                <UITabularColumnMenu
                  :column="id" :label="labels[id]" :column-state="columnState" :controller="tree"
                  :groupable="groupable.includes(id)" :grouped="current.groups.some(group => group.columnID === id)"
                />
              </span>
            </Tree.ColumnHeader>
          </Tree.HeaderRow>
        </Tree.Header>
        <Tree.Body v-slot="{ row }">
          <Tree.Cell column="property" data-opus-tree-column>
            <Tree.RowDisclosure v-if="row.kind === 'group'" :aria-label="`${row.cells[current.groups[row.depth]?.columnID ?? 'property']} 펼치기 또는 접기`">
              <ChevronRight aria-hidden="true" />
            </Tree.RowDisclosure>
            {{ row.kind === 'group' ? row.cells[current.groups[row.depth]?.columnID ?? 'property'] : row.cells.property }}
          </Tree.Cell>
          <Tree.Cell column="roomType">{{ row.kind === 'group' ? '' : row.cells.roomType }}</Tree.Cell>
          <Tree.Cell column="region">{{ row.kind === 'group' ? '' : row.cells.region }}</Tree.Cell>
          <Tree.Cell column="propertyType">{{ row.kind === 'group' ? '' : row.cells.propertyType }}</Tree.Cell>
          <Tree.Cell column="availableRooms" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.availableRooms }}실</Tree.Cell>
        </Tree.Body>
      </Tree.Root>
    </Tree.Provider>
  </div>
</template>

<style scoped>
.grouping {
  max-block-size: 24rem;
  overflow: auto;
}

.grouping__heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-xs);
  min-inline-size: 0;
}
</style>
