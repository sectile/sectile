<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataTreeGridComponents, useDataTreeGrid } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataTreeGrid>[0]>

// The columns come with the source's schema: `size`, `minSize`, `grow`, `initialPin` and `autoSize` are declared there.
const { resolve, initialView, query, defaultExpansion = [] } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
  defaultExpansion?: readonly string[]
}>()

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const tree = useDataTreeGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
  defaultExpansion,
})
const DataTreeGrid = createDataTreeGridComponents(tree)

const labels: Readonly<Record<string, string>> = {
  region: '지역', propertyType: '숙소 유형', property: '숙소', roomType: '숙소와 객실', nightlyRate: '1박 요금',
  capacity: '최대 인원', availableRooms: '잔여 객실', occupancy: '예약률', rating: '평점',
}
const won = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 })
const decimal = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
</script>

<template>
  <div class="columns" role="region" aria-label="열 구성 스크롤 영역" tabindex="0">
    <DataTreeGrid.Provider v-slot="{ columnState }">
      <DataTreeGrid.Root aria-label="숙소 재고 열 구성" v-slot="{ columns }">
        <DataTreeGrid.Header>
          <DataTreeGrid.HeaderRow>
            <DataTreeGrid.ColumnHeader v-for="id in columns" :key="id" :column="id" reorderable>
              <span class="columns__heading">
                {{ labels[id] }}
                <UITabularColumnMenu :column="id" :label="labels[id]!" :column-state="columnState" :controller="tree" />
              </span>
              <DataTreeGrid.ColumnResizeHandle :column="id" :aria-label="`${labels[id]} 열 너비 조절`" />
            </DataTreeGrid.ColumnHeader>
          </DataTreeGrid.HeaderRow>
        </DataTreeGrid.Header>
        <DataTreeGrid.Body v-slot="{ row }">
          <DataTreeGrid.Cell v-for="id in columns" :key="id" :column="id" :data-opus-tree-column="id === 'roomType' || undefined">
            <template v-if="id === 'roomType'">
              <DataTreeGrid.RowDisclosure v-if="row.kind === 'group'" :aria-label="`${row.cells.region ?? row.cells.property} 펼치기 또는 접기`">
                <ChevronRight aria-hidden="true" />
              </DataTreeGrid.RowDisclosure>
              {{ row.kind === 'group' ? row.cells.region ?? row.cells.property : row.cells.roomType }}
            </template>
            <template v-else-if="id === 'nightlyRate'">{{ won.format(Number(row.cells.nightlyRate)) }}원</template>
            <template v-else-if="id === 'rating'">{{ decimal.format(Number(row.cells.rating)) }}</template>
            <template v-else>{{ row.cells[id] }}</template>
          </DataTreeGrid.Cell>
        </DataTreeGrid.Body>
      </DataTreeGrid.Root>
    </DataTreeGrid.Provider>
  </div>
</template>

<style scoped>
.columns {
  max-block-size: 22rem;
  overflow: auto;
}

.columns__heading {
  display: inline-flex;
  align-items: center;
  gap: var(--opus-space-xs);
  min-inline-size: 0;
}
</style>
