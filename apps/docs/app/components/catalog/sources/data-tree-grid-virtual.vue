<script lang="ts">
export const groupCount = 500

export const childCount = 30

export const number = new Intl.NumberFormat('ko-KR')
</script>

<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataTreeGridComponents, useDataTreeGrid, useTabularVirtual } from '@sectile/opus'
import { useTemplateRef, watch } from 'vue'

type Row =
  | { kind: 'group'; id: string; parentGroupID: null; depth: 0; expanded: boolean; cells: Record<string, string> }
  | { kind: 'leaf'; id: string; parentGroupID: string; depth: 1; cells: Record<string, string> }

// The rows a person sees: each group, followed by its children while it is expanded.
function visibleRows(expansion: readonly string[]): Row[] {
  const open = new Set(expansion)
  const rows: Row[] = []
  for (let group = 0; group < groupCount; group += 1) {
    const id = `g${group}`
    const expanded = open.has(id)
    rows.push({ kind: 'group', id, parentGroupID: null, depth: 0, expanded, cells: { name: `부서 ${number.format(group + 1)}`, summary: `프로젝트 ${childCount}개` } })
    if (!expanded) continue
    for (let child = 0; child < childCount; child += 1) {
      rows.push({ kind: 'leaf', id: `${id}-${child}`, parentGroupID: id, depth: 1, cells: { name: `프로젝트 ${group + 1}-${child + 1}`, summary: child % 2 ? '검토 중' : '진행 중' } })
    }
  }
  return rows
}

const access = (start: number, size: number, total: number | null) => ({
  kind: 'window' as const,
  window: { start, size, total, revision: 0, requestGeneration: 0, pending: null },
})

const tree = useDataTreeGrid({
  limits: { maxRetainedWindowRows: 500 },
  defaultAccessState: access(0, 100, null),
  // Opening a group makes the rows after it move; the window follows the rows the viewport reaches.
  source: request => {
    const all = visibleRows(request.expansion)
    const { start, count } = request.access.kind === 'window' ? request.access : { start: 0, count: 100 }
    return {
      ...request, rows: all.slice(start, start + count), viewRevision: request.requestID,
      matchingLeafCount: { kind: 'known', value: groupCount * childCount },
      visibleRowCount: { kind: 'known', value: all.length },
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'name' }, { id: 'summary' }], headers: [] },
      removedRowIDs: [],
    }
  },
  defaultExpansion: ['g0', 'g1', 'g250'],
})

const Tree = createDataTreeGridComponents(tree)

const scrollport = useTemplateRef<HTMLElement>('scrollport')

const virtual = useTabularVirtual({ controller: tree, scrollport, rowExtent: 40, overscan: 6, columns: false })

const rowCount = defineModel<number>('rowCount', { default: 0 })

watch(virtual.rowCount, count => { rowCount.value = count }, { immediate: true })

function jump(ratio: number) {
  const element = scrollport.value
  if (element) element.scrollTop = (element.scrollHeight - element.clientHeight) * ratio
}
</script>

<template>
  <div class="example-surface__bar">
    <strong>부서별 프로젝트</strong>
    <span class="example-surface__actions">
      <UIButton size="sm" variant="outline" @click="jump(0.5)">가운데로 이동</UIButton>
      <UIButton size="sm" variant="outline" @click="jump(1)">끝으로 이동</UIButton>
    </span>
  </div>
  <div ref="scrollport" class="virtual-scroll" data-opus-tabular-scroll role="region" tabindex="0" aria-label="부서별 프로젝트 스크롤">
    <Tree.Provider>
      <Tree.Root aria-label="부서별 프로젝트" :on-command="virtual.onCommand">
        <Tree.Header>
          <Tree.HeaderRow>
            <Tree.ColumnHeader column="name">부서와 프로젝트</Tree.ColumnHeader>
            <Tree.ColumnHeader column="summary">요약</Tree.ColumnHeader>
          </Tree.HeaderRow>
        </Tree.Header>
        <Tree.Body :virtual="virtual" v-slot="{ row }">
          <Tree.Cell column="name" data-opus-tree-column>
            <Tree.RowDisclosure v-if="row.kind === 'group'" :aria-label="`${row.cells['name']} 펼치기 또는 접기`">
              <ChevronRight aria-hidden="true" />
            </Tree.RowDisclosure>
            {{ row.cells['name'] }}
          </Tree.Cell>
          <Tree.Cell column="summary">{{ row.cells['summary'] }}</Tree.Cell>
        </Tree.Body>
      </Tree.Root>
    </Tree.Provider>
  </div>
</template>

<style scoped>
.virtual-scroll { block-size: 22rem; overflow-anchor: none; }
.example-surface__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-sm) var(--opus-space-md);
  min-block-size: var(--opus-control-height-small);
  padding-inline: var(--opus-space-xs);
  font-size: var(--opus-font-size-body-sm);
}
.example-surface__actions { display: flex; gap: var(--opus-space-xs); }
</style>
