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
  <div class="grouping" data-opus-tabular-scroll role="region" aria-label="숙소 묶기 스크롤 영역" tabindex="0">
    <DataTreeGrid.Provider v-slot="{ query: current }">
      <DataTreeGrid.Root aria-label="숙소 재고" v-slot="{ columns: visible }">
        <DataTreeGrid.Header>
          <DataTreeGrid.HeaderRow>
            <DataTreeGrid.ColumnHeader
              v-for="id in visible" :key="id" v-slot="{ columnState }" :column="id"
              :data-opus-tabular-align="id === 'availableRooms' ? 'end' : undefined"
            >
              <span class="grouping__heading">
                <span class="grouping__label">{{ labels[id as keyof typeof labels] }}</span>
                <UITabularColumnMenu
                  :column="id" :label="labels[id as keyof typeof labels]" :column-state="columnState" :controller="tree"
                  :groupable="groupable.includes(id)" :grouped="current.groups.some(group => group.columnID === id)"
                />
              </span>
            </DataTreeGrid.ColumnHeader>
          </DataTreeGrid.HeaderRow>
        </DataTreeGrid.Header>
        <DataTreeGrid.Body v-slot="{ row }">
          <DataTreeGrid.Cell
            v-for="id in visible" :key="id" :column="id"
            :data-opus-tree-column="id === 'property' || undefined"
            :data-opus-tabular-align="id === 'availableRooms' ? 'end' : undefined" :data-opus-tabular-numeric="id === 'availableRooms' ? '' : undefined"
          >
            <template v-if="id === 'property'">
              <DataTreeGrid.RowDisclosure v-if="row.kind === 'group'" :aria-label="`${row.cells[current.groups[row.depth]?.columnID ?? 'property']} 펼치기 또는 접기`">
                <ChevronRight aria-hidden="true" />
              </DataTreeGrid.RowDisclosure>
              {{ row.kind === 'group' ? row.cells[current.groups[row.depth]?.columnID ?? 'property'] : row.cells.property }}
            </template>
            <template v-else-if="id === 'availableRooms'">{{ row.cells.availableRooms }}실</template>
            <template v-else>{{ row.kind === 'group' ? '' : row.cells[id] }}</template>
          </DataTreeGrid.Cell>
        </DataTreeGrid.Body>
      </DataTreeGrid.Root>
    </DataTreeGrid.Provider>
  </div>
</template>

<style scoped>
.grouping {
  block-size: 24rem;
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
