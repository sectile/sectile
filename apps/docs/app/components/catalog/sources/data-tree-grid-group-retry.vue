<script lang="ts">
export type ReadProjects = (departmentID: string, signal: AbortSignal) => Promise<readonly string[]>
</script>

<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataTreeGridComponents, createTabularSource, useDataTreeGrid } from '@sectile/opus'

const departments = [
  { id: 'product', name: '제품' },
  { id: 'operations', name: '운영' },
]

const { readProjects } = defineProps<{ readProjects: ReadProjects }>()

const tree = useDataTreeGrid({
  source: createTabularSource({
    columns: [{ id: 'name' }, { id: 'summary' }],
    source: {
      async read(request, { signal }) {
        const rows = []
        for (const { id, name } of departments) {
          const expanded = request.expansion.includes(id)
          rows.push({ kind: 'group' as const, id, parentGroupID: null, depth: 0, expanded, cells: { name, summary: '' } })
          if (!expanded) continue
          for (const [index, project] of (await readProjects(id, signal)).entries()) {
            rows.push({ kind: 'leaf' as const, id: `${id}-${index}`, parentGroupID: id, depth: 1, cells: { name: project, summary: '진행 중' } })
          }
        }
        return { rows, matchingLeafCount: rows.filter(row => row.kind === 'leaf').length }
      },
    },
  }),
})

const Tree = createDataTreeGridComponents(tree)
</script>

<template>
  <Tree.Provider>
    <Tree.Root aria-label="부서별 프로젝트">
      <Tree.Header>
        <Tree.HeaderRow>
          <Tree.ColumnHeader column="name">부서와 프로젝트</Tree.ColumnHeader>
          <Tree.ColumnHeader column="summary">요약</Tree.ColumnHeader>
        </Tree.HeaderRow>
      </Tree.Header>
      <Tree.Body>
        <template #default="{ row, groupStatus, retry }">
          <Tree.Cell column="name" data-opus-tree-column>
            <Tree.RowDisclosure v-if="row.kind === 'group'" :aria-label="`${row.cells.name} 프로젝트`">
              <ChevronRight aria-hidden="true" />
            </Tree.RowDisclosure>
            {{ row.cells.name }}
            <template v-if="groupStatus === 'loading'">불러오는 중…</template>
            <template v-else-if="groupStatus === 'error'">
              프로젝트를 불러오지 못했습니다.
              <UIButton size="sm" variant="soft" @click="retry">다시 시도</UIButton>
            </template>
          </Tree.Cell>
          <Tree.Cell column="summary">{{ row.cells.summary }}</Tree.Cell>
        </template>
        <!-- 그룹 행이 실패를 보여 주므로 본문 위의 기본 안내는 두지 않습니다. -->
        <template #error />
      </Tree.Body>
    </Tree.Root>
  </Tree.Provider>
</template>
