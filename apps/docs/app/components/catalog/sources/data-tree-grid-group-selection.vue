<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataTreeGridComponents, defineComponentHandlers, useDataTreeGrid, type TabularGroupSelectionAggregate, type TabularRowSelection } from '@sectile/opus'
import { computed, watch } from 'vue'

type Options = NonNullable<Parameters<typeof useDataTreeGrid>[0]>

// The service holds the full membership of each group, however few of its rows are on screen. `membership` is what the
// service reported for each group, and `readMembers` asks it again for one group when a selection needs its rooms.
const { resolve, initialView, query, membership, readMembers, defaultExpansion = [] } = defineProps<{
  resolve: Options['source']
  initialView: Options['initialView']
  query: Options['defaultQuery']
  membership: Readonly<Record<string, readonly string[]>>
  readMembers: (groupID: string) => Promise<readonly string[]>
  defaultExpansion?: readonly string[]
}>()

const membershipRevision = 1
const access = { kind: 'page', page: 1, itemsPerPage: 50, cursor: null } as const

const tree = useDataTreeGrid({
  source: resolve,
  initialView,
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  defaultQuery: query,
  defaultExpansion,
})
const DataTreeGrid = createDataTreeGridComponents(tree)
const state = computed(() => tree.snapshot.value.tabular.state)

watch([() => state.value.sourceGeneration, () => state.value.matchRevision], ([sourceGeneration, matchRevision]) => {
  tree.dispatch({ type: 'sync-group-membership-revision', sourceGeneration, matchRevision, membershipRevision })
}, { immediate: true })

function selected(id: string, selection: TabularRowSelection) {
  return selection.kind === 'explicit-rows' ? selection.rowIDs.includes(id) : !selection.excludedRowIDs.includes(id)
}

// How many of a group's rooms are selected, from the selection and the rooms the group holds.
const aggregates = computed(() => {
  const { sourceGeneration, matchRevision, rowSelectionRevision, rowSelection, groupSelection } = state.value
  return new Map<string, TabularGroupSelectionAggregate | null>(Object.entries(membership).map(([groupID, ids]) => [
    groupID,
    groupSelection.membershipRevision === membershipRevision ? {
      scope: { groupID, sourceGeneration, matchRevision, rowSelectionRevision, membershipRevision },
      totalLeafCount: ids.length,
      selectedLeafCount: ids.filter(id => selected(id, rowSelection)).length,
    } : null,
  ]))
})

const handlers = defineComponentHandlers(DataTreeGrid.Root, {
  async 'command'(command) {
    if (command.type !== 'request-bulk-selection' || command.target.kind !== 'group-leaves' || !command.target.intent) return
    const { scope, requestID, rowSelection, selected: selectGroup } = command.target.intent
    try {
      const ids = await readMembers(scope.groupID)
      if (tree.getSnapshot().tabular.state.groupSelection.pending?.requestID !== requestID) return
      const changedRowIDs = ids.filter(id => selected(id, rowSelection) !== selectGroup)
      tree.dispatch({ type: 'resolve-group-leaf-selection', requestID, scope, changedRowIDs })
    } catch {
      tree.dispatch({ type: 'fail-group-leaf-selection', requestID, scope })
    }
  },
})

const won = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 })
</script>

<template>
  <div class="group-selection" data-opus-tabular-scroll role="region" aria-label="지역별 객실 선택 스크롤 영역" tabindex="0">
    <DataTreeGrid.Provider v-slot="{ query: current }">
      <DataTreeGrid.Root aria-label="지역별 객실" v-bind="handlers">
        <DataTreeGrid.Header>
          <DataTreeGrid.HeaderRow>
            <DataTreeGrid.ColumnHeader column="selected">
              <DataTreeGrid.BulkSelectionControl :target="{ kind: 'all-matching' }" aria-label="검색 결과 모두 선택" />
            </DataTreeGrid.ColumnHeader>
            <DataTreeGrid.ColumnHeader column="roomType">지역, 숙소, 객실</DataTreeGrid.ColumnHeader>
            <DataTreeGrid.ColumnHeader column="nightlyRate" data-opus-tabular-align="end">1박 요금</DataTreeGrid.ColumnHeader>
          </DataTreeGrid.HeaderRow>
        </DataTreeGrid.Header>
        <DataTreeGrid.Body v-slot="{ row }">
          <DataTreeGrid.Cell column="selected">
            <DataTreeGrid.BulkSelectionControl
              v-if="row.kind === 'group'"
              :target="{ kind: 'group-leaves', groupID: row.id }"
              :group-selection="aggregates.get(row.id) ?? null"
              :aria-label="`${row.cells[current.groups[row.depth]!.columnID]} 하위 객실 선택`"
            />
            <DataTreeGrid.RowSelectionControl v-else name="room" :value="row.id" :aria-label="`${row.cells.property} ${row.cells.roomType} 선택`" />
          </DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="roomType" data-opus-tree-column>
            <DataTreeGrid.RowDisclosure v-if="row.kind === 'group'" :aria-label="`${row.cells[current.groups[row.depth]!.columnID]} 하위 객실 펼치기`">
              <ChevronRight aria-hidden="true" />
            </DataTreeGrid.RowDisclosure>
            {{ row.kind === 'group' ? row.cells[current.groups[row.depth]!.columnID] : `${row.cells.property} ${row.cells.roomType}` }}
          </DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="nightlyRate" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ won.format(Number(row.cells.nightlyRate)) }}원</DataTreeGrid.Cell>
        </DataTreeGrid.Body>
      </DataTreeGrid.Root>
    </DataTreeGrid.Provider>
    <p v-if="state.groupSelection.error" role="status">그룹 선택을 처리하지 못했습니다. 다시 시도해 주세요.</p>
  </div>
</template>

<style scoped>
.group-selection {
  block-size: 24rem;
}
</style>
