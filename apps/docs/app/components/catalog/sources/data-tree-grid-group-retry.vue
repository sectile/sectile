<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataTreeGridComponents, useDataTreeGrid } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataTreeGrid>[0]>

const { resolve, initialView, query } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
}>()

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const tree = useDataTreeGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
})
const Tree = createDataTreeGridComponents(tree)

const won = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 })
</script>

<template>
  <div class="regions" role="region" aria-label="지역별 숙소 스크롤 영역" tabindex="0">
    <Tree.Provider>
      <Tree.Root aria-label="지역별 숙소">
        <Tree.Header>
          <Tree.HeaderRow>
            <Tree.ColumnHeader column="roomType">지역과 객실</Tree.ColumnHeader>
            <Tree.ColumnHeader column="nightlyRate" data-opus-tabular-align="end">1박 요금</Tree.ColumnHeader>
            <Tree.ColumnHeader column="availableRooms" data-opus-tabular-align="end">잔여 객실</Tree.ColumnHeader>
          </Tree.HeaderRow>
        </Tree.Header>
        <Tree.Body v-slot="{ row, groupStatus }">
          <Tree.Cell column="roomType" data-opus-tree-column>
            <Tree.RowDisclosure v-if="row.kind === 'group'" :aria-label="`${row.cells.region} 펼치기 또는 접기`">
              <ChevronRight aria-hidden="true" />
            </Tree.RowDisclosure>
            {{ row.kind === 'group' ? row.cells.region : `${row.cells.property} ${row.cells.roomType}` }}
            <UIBadge v-if="groupStatus === 'loading'" tone="accent" role="status">불러오는 중</UIBadge>
            <!-- The body's notice row announces the failure and owns the retry, so the group only marks itself. -->
            <UIBadge v-else-if="groupStatus === 'error'" tone="danger">불러오지 못함</UIBadge>
          </Tree.Cell>
          <Tree.Cell column="nightlyRate" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ won.format(Number(row.cells.nightlyRate)) }}원</Tree.Cell>
          <Tree.Cell column="availableRooms" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.availableRooms }}실</Tree.Cell>
        </Tree.Body>
      </Tree.Root>
    </Tree.Provider>
  </div>
</template>

<style scoped>
.regions {
  max-block-size: 22rem;
  overflow: auto;
}
</style>
