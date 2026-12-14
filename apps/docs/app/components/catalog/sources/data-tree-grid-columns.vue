<script lang="ts">
// The columns a person can show or hide, in the order the visibility list offers them. The tree column is not
// listed and has no column menu, so it always stays.
export const columns = [
  { id: 'nightlyRate', label: '1박 요금' },
  { id: 'capacity', label: '최대 인원' },
  { id: 'availableRooms', label: '잔여 객실' },
  { id: 'occupancy', label: '예약률' },
  { id: 'rating', label: '평점' },
] as const
</script>

<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataTreeGridComponents, useDataTreeGrid } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

type Options = NonNullable<Parameters<typeof useDataTreeGrid>[0]>

// The columns come with the source's schema: `size`, `minSize`, `grow`, `initialPin` and `autoSize` are declared there.
const { resolve, initialView, query, defaultExpansion = [] } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
  defaultExpansion?: readonly string[]
}>()

// The visible columns in display order, for the application to show.
const order = defineModel<readonly string[]>('order', { default: () => [] })

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const tree = useDataTreeGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
  defaultExpansion,
})
const DataTreeGrid = createDataTreeGridComponents(tree)

const labels: Readonly<Record<string, string>> = { roomType: '지역, 숙소, 객실', ...Object.fromEntries(columns.map(({ id, label }) => [id, label])) }
const numeric = new Set(['nightlyRate', 'capacity', 'availableRooms', 'occupancy', 'rating'])
const won = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 })
const decimal = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

const shown = computed(() => {
  void tree.snapshot.value
  const { start, center, end } = tree.getProjection().columns
  return [...start, ...center, ...end]
})
watchEffect(() => { order.value = shown.value })

// The page binds `<UITabularColumnVisibility :controller="tree" :columns />` in its toolbar.
defineExpose({ tree })
</script>

<template>
  <div class="columns" data-opus-tabular-scroll role="region" aria-label="열 구성 스크롤 영역" tabindex="0">
    <DataTreeGrid.Provider v-slot="{ columnState }">
      <DataTreeGrid.Root aria-label="숙소 재고 열 구성" v-slot="{ columns: visible }">
        <DataTreeGrid.Header>
          <DataTreeGrid.HeaderRow>
            <DataTreeGrid.ColumnHeader v-for="id in visible" :key="id" :column="id" reorderable :data-opus-tabular-align="numeric.has(id) ? 'end' : undefined">
              <span class="columns__heading">
                <span class="columns__label">{{ labels[id] }}</span>
                <!-- The tree column has no menu: its hide item would remove the expand controls. -->
                <UITabularColumnMenu v-if="id !== 'roomType'" :column="id" :label="labels[id]!" :column-state="columnState" :controller="tree" />
              </span>
              <DataTreeGrid.ColumnResizeHandle :column="id" :aria-label="`${labels[id]} 열 너비 조절`" />
            </DataTreeGrid.ColumnHeader>
          </DataTreeGrid.HeaderRow>
        </DataTreeGrid.Header>
        <DataTreeGrid.Body v-slot="{ row }">
          <DataTreeGrid.Cell v-for="id in visible" :key="id" :column="id"
            :data-opus-tree-column="id === 'roomType' || undefined"
            :data-opus-tabular-align="numeric.has(id) ? 'end' : undefined" :data-opus-tabular-numeric="numeric.has(id) ? '' : undefined"
          >
            <template v-if="id === 'roomType'">
              <DataTreeGrid.RowDisclosure v-if="row.kind === 'group'" :aria-label="`${row.cells.region ?? row.cells.property} 펼치기 또는 접기`">
                <ChevronRight aria-hidden="true" />
              </DataTreeGrid.RowDisclosure>
              {{ row.kind === 'group' ? row.cells.region ?? row.cells.property : row.cells.roomType }}
            </template>
            <template v-else-if="id === 'nightlyRate'">{{ won.format(Number(row.cells.nightlyRate)) }}원</template>
            <template v-else-if="id === 'rating' || id === 'occupancy'">{{ decimal.format(Number(row.cells[id])) }}</template>
            <template v-else>{{ row.cells[id] }}</template>
          </DataTreeGrid.Cell>
        </DataTreeGrid.Body>
      </DataTreeGrid.Root>
    </DataTreeGrid.Provider>
  </div>
</template>

<style scoped>
.columns {
  block-size: 22rem;
}

.columns__heading {
  display: inline-flex;
  align-items: center;
  gap: var(--opus-space-xs);
  min-inline-size: 0;
}

.columns__label {
  min-inline-size: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
