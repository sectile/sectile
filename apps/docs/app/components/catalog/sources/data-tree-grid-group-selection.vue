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
const Tree = createDataTreeGridComponents(tree)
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

const handlers = defineComponentHandlers(Tree.Root, {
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
  <div class="group-selection" role="region" aria-label="지역별 객실 선택 스크롤 영역" tabindex="0">
    <Tree.Provider v-slot="{ query: current }">
      <Tree.Root aria-label="지역별 객실" v-bind="handlers">
        <Tree.Header>
          <Tree.HeaderRow>
            <Tree.ColumnHeader column="selected">
              <Tree.BulkSelectionControl :target="{ kind: 'all-matching' }" aria-label="검색 결과 모두 선택" />
            </Tree.ColumnHeader>
            <Tree.ColumnHeader column="roomType">지역, 숙소, 객실</Tree.ColumnHeader>
            <Tree.ColumnHeader column="nightlyRate" data-opus-tabular-align="end">1박 요금</Tree.ColumnHeader>
          </Tree.HeaderRow>
        </Tree.Header>
        <Tree.Body v-slot="{ row }">
          <Tree.Cell column="selected">
            <Tree.BulkSelectionControl
              v-if="row.kind === 'group'"
              :target="{ kind: 'group-leaves', groupID: row.id }"
              :group-selection="aggregates.get(row.id) ?? null"
              :aria-label="`${row.cells[current.groups[row.depth]!.columnID]} 하위 객실 선택`"
            />
            <Tree.RowSelectionControl v-else name="room" :value="row.id" :aria-label="`${row.cells.property} ${row.cells.roomType} 선택`" />
          </Tree.Cell>
          <Tree.Cell column="roomType" data-opus-tree-column>
            <Tree.RowDisclosure v-if="row.kind === 'group'" :aria-label="`${row.cells[current.groups[row.depth]!.columnID]} 하위 객실 펼치기`">
              <ChevronRight aria-hidden="true" />
            </Tree.RowDisclosure>
            {{ row.kind === 'group' ? row.cells[current.groups[row.depth]!.columnID] : `${row.cells.property} ${row.cells.roomType}` }}
          </Tree.Cell>
          <Tree.Cell column="nightlyRate" data-opus-tabular-align="end" data-opus-tabular-numeric>{{ won.format(Number(row.cells.nightlyRate)) }}원</Tree.Cell>
        </Tree.Body>
      </Tree.Root>
    </Tree.Provider>
    <p v-if="state.groupSelection.error" role="status">그룹 선택을 처리하지 못했습니다. 다시 시도해 주세요.</p>
  </div>
</template>

<style scoped>
.group-selection {
  max-block-size: 24rem;
  overflow: auto;
}
</style>
