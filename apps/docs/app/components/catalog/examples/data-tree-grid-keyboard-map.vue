<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataTreeGridComponents, useDataTreeGrid, useDataTreeGridContext } from '@sectile/opus'
import { defineComponent, h } from 'vue'

const teams = [
  { id: 'design', name: '디자인', members: ['민지', '하윤', '도현'] },
  { id: 'dev', name: '개발', members: ['서준', '지우', '유나', '태오'] },
  { id: 'ops', name: '운영', members: ['시우', '아린'] },
]
const total = teams.reduce((sum, team) => sum + team.members.length, 0)

const tree = useDataTreeGrid({
  defaultExpansion: ['design', 'dev'],
  defaultAccessState: { kind: 'page', page: 1, itemsPerPage: 20, visibleRowCount: null, pagination: null },
  source: (request) => {
    const rows = teams.flatMap((team) => {
      const open = request.expansion.includes(team.id)
      return [
        { kind: 'group' as const, id: team.id, parentGroupID: null, depth: 0, expanded: open, cells: { name: team.name, role: `${team.members.length}명` } },
        ...(open ? team.members.map((member, index) => ({
          kind: 'leaf' as const, id: `${team.id}-${index}`, parentGroupID: team.id, depth: 1, cells: { name: member, role: index === 0 ? '리드' : '멤버' },
        })) : []),
      ]
    })
    return {
      ...request, rows, viewRevision: request.requestID,
      matchingLeafCount: { kind: 'known', value: total },
      visibleRowCount: { kind: 'known', value: rows.length },
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'name' }, { id: 'role' }], headers: [] },
      removedRowIDs: [],
    }
  },
})
const DataTreeGrid = createDataTreeGridComponents(tree)

const TreeSummary = defineComponent({
  setup() {
    const { snapshot } = useDataTreeGridContext()
    return () => {
      const address = snapshot.value.cursor.current
      const state = snapshot.value.tabular.state
      const open = address === null ? null : state.expansion.includes(address.rowID)
      return h('p', { 'aria-live': 'polite' }, [
        address ? `현재 행 ${address.rowID}` : '현재 셀 없음',
        `, 펼친 그룹 ${state.expansion.length}개`,
        open === null ? '' : open ? ', 이 그룹은 펼쳐져 있습니다' : '',
      ])
    }
  },
})
</script>

<template>
  <div>
    <DataTreeGrid.Provider>
      <DataTreeGrid.Root aria-label="팀 구성">
        <DataTreeGrid.Header>
          <DataTreeGrid.HeaderRow>
            <DataTreeGrid.ColumnHeader column="name">이름</DataTreeGrid.ColumnHeader>
            <DataTreeGrid.ColumnHeader column="role">역할</DataTreeGrid.ColumnHeader>
          </DataTreeGrid.HeaderRow>
        </DataTreeGrid.Header>
        <DataTreeGrid.Body v-slot="{ row }">
          <DataTreeGrid.Cell column="name" data-opus-tree-column>
            <DataTreeGrid.RowDisclosure v-if="row.kind === 'group'" :aria-label="`${row.cells.name} 펼치기 또는 접기`">
              <ChevronRight aria-hidden="true" />
            </DataTreeGrid.RowDisclosure>
            {{ row.cells.name }}
          </DataTreeGrid.Cell>
          <DataTreeGrid.Cell column="role">{{ row.cells.role }}</DataTreeGrid.Cell>
        </DataTreeGrid.Body>
      </DataTreeGrid.Root>
      <TreeSummary />
    </DataTreeGrid.Provider>
    <dl class="key-map">
      <div><dt><kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd></dt><dd>셀 이동</dd></div>
      <div><dt><kbd>Alt</kbd> + <kbd>→</kbd></dt><dd>그룹 펼치기</dd></div>
      <div><dt><kbd>Alt</kbd> + <kbd>←</kbd></dt><dd>그룹 접기</dd></div>
      <div><dt><kbd>Enter</kbd></dt><dd>그룹 펼침 전환</dd></div>
      <div><dt><kbd>Home</kbd> <kbd>End</kbd></dt><dd>행의 처음과 끝</dd></div>
      <div><dt><kbd>Ctrl</kbd> + <kbd>Home</kbd> <kbd>End</kbd></dt><dd>첫 셀과 마지막 셀</dd></div>
      <div><dt><kbd>PageUp</kbd> <kbd>PageDown</kbd></dt><dd>한 화면만큼 이동</dd></div>
    </dl>
  </div>
</template>

<style scoped>
.key-map {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  gap: var(--opus-space-xs) var(--opus-space-md);
  margin-block: var(--opus-space-md) 0;
}

.key-map div {
  display: flex;
  gap: var(--opus-space-sm);
}

.key-map dd {
  margin: 0;
  color: var(--opus-color-text-muted);
}
</style>
