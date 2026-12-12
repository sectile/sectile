<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataTreeGridComponents, useDataTreeGrid } from '@sectile/opus'

type Options = NonNullable<Parameters<typeof useDataTreeGrid>[0]>

const { resolve, initialView, query, defaultExpansion = [], defaultDetails = [] } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
  defaultExpansion?: readonly string[]
  /** The rooms whose detail row starts open. */
  defaultDetails?: readonly string[]
}>()

const emit = defineEmits<{ reserve: [roomID: string] }>()

const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const tree = useDataTreeGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
  defaultExpansion,
  defaultDetailExpansion: defaultDetails,
})
const Tree = createDataTreeGridComponents(tree)

const won = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 })
</script>

<template>
  <div class="details" role="region" aria-label="객실 상세 스크롤 영역" tabindex="0">
    <Tree.Provider v-slot="{ query: current }">
      <Tree.Root aria-label="숙소별 객실">
        <Tree.Header>
          <Tree.HeaderRow>
            <Tree.ColumnHeader column="roomType">숙소와 객실</Tree.ColumnHeader>
            <Tree.ColumnHeader column="nightlyRate" data-opus-tabular-align="end">1박 요금</Tree.ColumnHeader>
            <Tree.ColumnHeader column="availableRooms" data-opus-tabular-align="end">잔여 객실</Tree.ColumnHeader>
          </Tree.HeaderRow>
        </Tree.Header>
        <Tree.Body>
          <template #default="{ row }">
            <Tree.Cell column="roomType" data-opus-tree-column>
              <Tree.RowDisclosure v-if="row.kind === 'group'" :aria-label="`${row.cells[current.groups[row.depth]!.columnID]} 펼치기 또는 접기`">
                <ChevronRight aria-hidden="true" />
              </Tree.RowDisclosure>
              <Tree.DetailDisclosure v-else :aria-label="`${row.cells.roomType} 상세`">
                <ChevronRight aria-hidden="true" />
              </Tree.DetailDisclosure>
              {{ row.kind === 'group' ? row.cells[current.groups[row.depth]!.columnID] : row.cells.roomType }}
            </Tree.Cell>
            <Tree.Cell column="nightlyRate" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ won.format(Number(row.cells.nightlyRate)) }}원</Tree.Cell>
            <Tree.Cell column="availableRooms" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ row.cells.availableRooms }}실</Tree.Cell>
          </template>
          <template #detail="{ row }">
            <span>최대 {{ row.cells.capacity }}명, 앞으로 30일 예약률 {{ row.cells.occupancy }}%, 평점 {{ row.cells.rating }}</span>
            <UIButton size="sm" variant="outline" @click="emit('reserve', row.id)">예약 문의</UIButton>
          </template>
        </Tree.Body>
      </Tree.Root>
    </Tree.Provider>
  </div>
</template>

<style scoped>
.details {
  max-block-size: 22rem;
  overflow: auto;
}
</style>
