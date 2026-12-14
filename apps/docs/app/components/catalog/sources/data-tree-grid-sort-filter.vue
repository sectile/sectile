<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataTreeGridComponents, useDataTreeGrid } from '@sectile/opus'
import { watch } from 'vue'

type Options = NonNullable<Parameters<typeof useDataTreeGrid>[0]>

// `resolve` groups the rooms by region, then applies the filters and the sort rules of the same query inside each group.
const { resolve, initialView, query } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
}>()

// The sort rules in priority order, for the application to show.
const sort = defineModel<readonly { columnID: string; direction: 'ascending' | 'descending' }[]>('sort', { default: () => [] })

// The grid's load status, for the application to show while a change is on its way or has failed.
const status = defineModel<ReturnType<typeof useDataTreeGrid>['status']['value']>('status', { default: 'not-loaded' })

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const tree = useDataTreeGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
  onQueryChange: value => { sort.value = value.sort.map(({ columnID, direction }) => ({ columnID, direction })) },
})
const DataTreeGrid = createDataTreeGridComponents(tree)

watch(tree.status, value => { status.value = value }, { immediate: true })

const won = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 })
const decimal = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
</script>

<template>
  <div class="regions" data-opus-tabular-scroll role="region" aria-label="정렬과 필터를 적용한 숙소 스크롤 영역" tabindex="0">
    <DataTreeGrid.Provider>
      <DataTreeGrid.Root aria-label="지역별 객실">
        <DataTreeGrid.Header>
          <DataTreeGrid.HeaderRow>
            <DataTreeGrid.ColumnHeader column="roomType">지역과 객실</DataTreeGrid.ColumnHeader>
            <DataTreeGrid.ColumnHeader column="nightlyRate" data-opus-tabular-align="end">
              1박 요금
              <DataTreeGrid.SortTrigger column="nightlyRate" aria-label="1박 요금 정렬" />
              <UITabularFilterPopover label="1박 요금 필터" :controller="tree" column="nightlyRate" kind="number" />
            </DataTreeGrid.ColumnHeader>
            <DataTreeGrid.ColumnHeader column="rating" data-opus-tabular-align="end">
              평점
              <DataTreeGrid.SortTrigger column="rating" aria-label="평점 정렬" />
            </DataTreeGrid.ColumnHeader>
          </DataTreeGrid.HeaderRow>
        </DataTreeGrid.Header>
        <DataTreeGrid.Body v-slot="{ row }">
          <DataTreeGrid.Cell column="roomType" data-opus-tree-column>
            <DataTreeGrid.RowDisclosure v-if="row.kind === 'group'" :aria-label="`${row.cells.region} 객실 펼치기 또는 접기`">
              <ChevronRight aria-hidden="true" />
            </DataTreeGrid.RowDisclosure>
            {{ row.kind === 'group' ? row.cells.region : `${row.cells.property} ${row.cells.roomType}` }}
          </DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="nightlyRate" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ won.format(Number(row.cells.nightlyRate)) }}원</DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="rating" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ decimal.format(Number(row.cells.rating)) }}</DataTreeGrid.Cell>
        </DataTreeGrid.Body>
      </DataTreeGrid.Root>
    </DataTreeGrid.Provider>
  </div>
</template>

<style scoped>
.regions {
  block-size: 22rem;
}
</style>
