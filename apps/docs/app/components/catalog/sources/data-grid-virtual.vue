<script lang="ts">
export const total = 100_000

export const number = new Intl.NumberFormat('ko-KR')
</script>

<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataGridComponents, useDataGrid, useTabularVirtual } from '@sectile/opus'
import { useTemplateRef, watch } from 'vue'

const regions = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종']

const months = Array.from({ length: 24 }, (_, index) => `m${index + 1}`)

const quarters = [0, 1, 2].map(index => ({ id: `q${index + 1}`, label: `${index + 1}분기`, months: months.slice(index * 8, index * 8 + 8) }))

const columns = [
  { id: 'code', size: 200, initialPin: 'start' as const },
  { id: 'region', size: 110, rowSpan: { kind: 'equal-adjacent' as const } },
  { id: 'name', size: 180, capabilities: ['edit' as const] },
  ...months.map(id => ({ id, size: 96 })),
  { id: 'sum', size: 120, initialPin: 'end' as const },
]

const headers = [
  { kind: 'group' as const, id: 'identity', label: '식별', children: [{ kind: 'column' as const, id: 'code', columnID: 'code' }] },
  { kind: 'group' as const, id: 'place', label: '분류', children: [
    { kind: 'column' as const, id: 'region', columnID: 'region' },
    { kind: 'column' as const, id: 'name', columnID: 'name' },
  ] },
  ...quarters.map(quarter => ({
    kind: 'group' as const, id: quarter.id, label: quarter.label,
    children: quarter.months.map(id => ({ kind: 'column' as const, id, columnID: id })),
  })),
  { kind: 'group' as const, id: 'totals', label: '합계', children: [{ kind: 'column' as const, id: 'sum', columnID: 'sum' }] },
]

const access = (start: number, size: number) => ({
  kind: 'window' as const,
  window: { start, size, total, revision: 0, requestGeneration: 0, pending: null },
})

// Saved names; the rest of the 100,000 rows are made when a block is requested.
const names = new Map<string, string>()

const grid = useDataGrid({
  // The window and everything it retains are small; the 100,000 rows are never held at once.
  limits: { maxRetainedWindowRows: 1_000 },
  commitValue: ({ changes }) => {
    for (const { cell, value } of changes) names.set(cell.rowID, String(value))
    grid.reload()
  },
  defaultAccessState: access(0, 100),
  defaultDetailExpansion: ['3', '12', '40'],
  source: request => {
    const { start, count } = request.access.kind === 'window' ? request.access : { start: 0, count: 100 }
    const rows = Array.from({ length: Math.max(0, Math.min(count, total - start)) }, (_, offset) => {
      const index = start + offset
      const cells: Record<string, string | number> = {
        code: `RT-${String(index + 1).padStart(6, '0')}`,
        region: regions[Math.floor(index / 7) % regions.length]!,
        name: names.get(String(index)) ?? `거래처 ${number.format(index + 1)}`,
      }
      let sum = 0
      for (let month = 0; month < months.length; month += 1) {
        const value = (index * (month + 3)) % 997
        cells[months[month]!] = value
        sum += value
      }
      cells['sum'] = sum
      return { kind: 'leaf' as const, id: String(index), cells }
    })
    return {
      ...request, rows, viewRevision: request.requestID,
      matchingLeafCount: { kind: 'known', value: total },
      visibleRowCount: { kind: 'known', value: total },
      columnSchema: { revision: request.columnSchemaRevision, columns, headers },
      removedRowIDs: [],
    }
  },
})

const DataGrid = createDataGridComponents(grid)

const scrollport = useTemplateRef<HTMLElement>('scrollport')

const virtual = useTabularVirtual({ controller: grid, scrollport, rowExtent: 40, detailExtent: 96, overscan: 6 })

const rowCount = defineModel<number>('rowCount', { default: 0 })

watch(virtual.rowCount, count => { rowCount.value = count }, { immediate: true })

function jump(ratio: number) {
  const element = scrollport.value
  if (element) element.scrollTop = (element.scrollHeight - element.clientHeight) * ratio
}
</script>

<template>
  <div class="example-surface__bar">
    <strong>거래처 월별 실적</strong>
    <span class="example-surface__actions">
      <UIButton size="sm" variant="outline" @click="jump(0.5)">가운데로 이동</UIButton>
      <UIButton size="sm" variant="outline" @click="jump(1)">끝으로 이동</UIButton>
    </span>
  </div>
  <div ref="scrollport" class="virtual-scroll" data-opus-tabular-scroll role="region" tabindex="0" aria-label="거래처 실적 스크롤">
    <DataGrid.Provider>
      <DataGrid.Root aria-label="거래처 월별 실적" :on-command="virtual.onCommand">
        <DataGrid.Header>
          <DataGrid.HeaderRow>
            <DataGrid.ColumnHeader header="identity">식별</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader header="place">분류</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader v-for="quarter in quarters" :key="quarter.id" :header="quarter.id">{{ quarter.label }}</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader header="totals">합계</DataGrid.ColumnHeader>
          </DataGrid.HeaderRow>
          <DataGrid.HeaderRow>
            <DataGrid.ColumnHeader column="code">코드</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="region">권역</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="name">거래처</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader v-for="(month, index) in months" :key="month" :column="month">{{ index + 1 }}월</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="sum">합계</DataGrid.ColumnHeader>
          </DataGrid.HeaderRow>
        </DataGrid.Header>
        <DataGrid.Body :virtual="virtual">
          <template #default="{ row, columns: shown }">
            <DataGrid.Cell v-for="column in shown" :key="column" :column="column" :data-opus-tabular-numeric="column === 'code' || column === 'region' || column === 'name' ? undefined : ''">
              <DataGrid.RowSelectionControl v-if="column === 'code'" name="partner" :value="row.id" :aria-label="`${row.cells['code']} 선택`" />
              <DataGrid.DetailDisclosure v-if="column === 'code'" :aria-label="`${row.cells['code']} 상세`">
                <ChevronRight aria-hidden="true" />
              </DataGrid.DetailDisclosure>
              <template v-if="column === 'name'">
                <UITabularTextEditor column="name" required :aria-label="`${row.cells['code']} 거래처 이름`" />
                <UITabularEditTrigger :aria-label="`${row.cells['code']} 거래처 이름 편집`" @click="grid.dispatch({ type: 'begin-edit', cell: { rowID: row.id, columnID: 'name' } })">
                  {{ row.cells['name'] }}
                </UITabularEditTrigger>
              </template>
              <template v-else>{{ row.cells[column] }}</template>
            </DataGrid.Cell>
          </template>
          <template #detail="{ row }">
            <div class="virtual-detail" :style="{ '--lines': (Number(row.id) % 3) + 1 }">
              <p v-for="line in (Number(row.id) % 3) + 1" :key="line">{{ row.cells['name'] }} 월별 실적 메모 {{ line }}</p>
            </div>
          </template>
        </DataGrid.Body>
      </DataGrid.Root>
    </DataGrid.Provider>
  </div>
</template>

<style scoped>
.virtual-scroll { block-size: 26rem; overflow-anchor: none; }
.virtual-detail { display: grid; gap: var(--opus-space-xs); padding-block: var(--opus-space-sm); }
.virtual-detail p { margin: 0; }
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
