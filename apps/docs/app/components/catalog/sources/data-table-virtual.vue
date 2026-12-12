<script lang="ts">
export const total = 20_000

export const number = new Intl.NumberFormat('ko-KR')
</script>

<script setup lang="ts">
import { createDenseTrackGridLayout, createUniformExtentIndex, createDataTableComponents, trackGridLayoutStrategy, useDataTable, useVirtualizer } from '@sectile/opus'
import { computed, shallowRef, useTemplateRef, watch } from 'vue'

const access = (start: number, size: number, revision: number) => ({
  kind: 'window' as const,
  window: { start, size, total, revision, requestGeneration: 0, pending: null },
})

const table = useDataTable({
  defaultAccessState: access(0, 12, 0),
  source: request => {
    const { start, count } = request.access.kind === 'window' ? request.access : { start: 0, count: 12 }
    const rows = Array.from({ length: count }, (_, index) => {
      const id = start + index
      return {
        kind: 'leaf' as const, id: String(id),
        cells: { name: `배송 기록 ${number.format(id + 1)}`, destination: ['서울', '부산', '대전'][id % 3]! },
      }
    })
    return {
      ...request, rows, viewRevision: request.requestID,
      matchingLeafCount: { kind: 'known', value: total },
      visibleRowCount: { kind: 'known', value: total },
      columnSchema: { revision: request.columnSchemaRevision, columns: [{ id: 'name' }, { id: 'destination' }], headers: [] },
      removedRowIDs: [],
    }
  },
})

const viewport = computed(() => {
  const current = table.snapshot.value.state.accessState
  return current.kind === 'window' ? { start: current.window.start, end: current.window.start + current.window.size } : { start: 0, end: 0 }
})

// Tabular keeps whole aligned blocks around the viewport; only the rows inside the viewport are rendered.
const rows = computed(() => {
  const accepted = table.acceptedViewState.value
  if (accepted.kind === 'none') return []
  const { start, end } = viewport.value
  return accepted.view.rows.filter(row => Number(row.id) >= start && Number(row.id) < end)
})

const start = computed(() => viewport.value.start)

const rowCount = defineModel<number>('rowCount', { default: 0 })

watch(() => rows.value.length, count => { rowCount.value = count }, { immediate: true })

const rowHeight = 48

const headerHeight = 36

const scrollport = useTemplateRef<HTMLElement>('scrollport')

const surface = useTemplateRef<HTMLElement>('surface')

const ids = Array.from({ length: total }, (_, index) => index)

const layout = shallowRef(createDenseTrackGridLayout({
  rows: createUniformExtentIndex(total, { kind: 'exact', value: rowHeight }),
  columns: createUniformExtentIndex(1, { kind: 'exact', value: 1 }),
  ids,
}))

const Table = createDataTableComponents(table)

const { scrollTo } = useVirtualizer({
  state: layout, strategy: trackGridLayoutStrategy, scrollport, surface,
  viewportInsets: { top: headerHeight },
  overscan: rowHeight * 4,
  onPlanChange({ placements }) {
    const first = placements[0]
    const last = placements.at(-1)
    const current = table.snapshot.value.state.accessState
    if (!first || !last || current.kind !== 'window') return
    const start = Number(first.id)
    const size = Number(last.id) - start + 1
    if (start === current.window.start && size === current.window.size) return
    table.dispatch({ type: 'set-access', accessState: access(start, size, current.window.revision + 1) })
  },
})

const end = computed(() => start.value + rows.value.length)
</script>

<template>
  <div class="example-surface__bar">
    <strong>배송 기록</strong>
    <UIButton size="sm" variant="outline" @click="scrollTo(14_999, 'center')">15,000번째 기록으로 이동</UIButton>
  </div>
  <div ref="scrollport" class="records-scroll" data-opus-tabular-scroll role="region" tabindex="0" aria-label="배송 기록 스크롤">
    <div ref="surface" data-opus-tabular-scroll-content>
      <Table.Provider>
        <Table.Root aria-label="가상화된 배송 기록"
          :style="{ '--opus-tabular-cell-height': rowHeight + 'px', '--opus-tabular-header-height': headerHeight + 'px' }">
          <Table.Header>
            <Table.HeaderRow>
              <Table.ColumnHeader column="name">기록</Table.ColumnHeader>
              <Table.ColumnHeader column="destination">도착지</Table.ColumnHeader>
            </Table.HeaderRow>
          </Table.Header>
          <Table.Body manual>
            <tr v-if="start > 0" aria-hidden="true"><td colspan="2" :style="{ height: start * rowHeight + 'px' }" /></tr>
            <Table.Row v-for="row in rows" :key="row.id" :row-i-d="row.id">
              <Table.Cell :row-i-d="row.id" column="name">{{ row.cells.name }}</Table.Cell>
              <Table.Cell :row-i-d="row.id" column="destination">{{ row.cells.destination }}</Table.Cell>
            </Table.Row>
            <tr v-if="end < total" aria-hidden="true"><td colspan="2" :style="{ height: (total - end) * rowHeight + 'px' }" /></tr>
          </Table.Body>
        </Table.Root>
      </Table.Provider>
    </div>
  </div>
</template>

<style scoped>
.records-scroll { block-size: 20rem; overflow-anchor: none; }
.records-scroll table { table-layout: fixed; }
.records-scroll td[style] { padding: 0; }
</style>

<style scoped>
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
</style>
