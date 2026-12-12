<script lang="ts">
export const total = 100_000

export const number = new Intl.NumberFormat('ko-KR')
</script>

<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { createDataGridComponents, useDataGrid, useTabularVirtual } from '@sectile/opus'
import { useTemplateRef, watch } from 'vue'

const genres = ['발라드', '인디', '힙합', 'R&B', '록', '재즈', '일렉트로닉', '어쿠스틱', '시티팝']
const heads = ['새벽 두 시의', '여름밤의', '네가 없는', '우리가 걷던', '조용히 켜진', '비 오는 날의', '늦가을의', '마지막 계절의', '오래된 필름 속', '낯선 도시의']
const tails = ['골목', '노래', '불빛', '편지', '바다', '라디오', '정류장', '기억', '하늘', '안부', '산책', '거리', '속삭임', '밤하늘']
const notes = ['신규 발매 주간에 재생 수가 가장 높았습니다.', '계절 플레이리스트에 담긴 뒤 꾸준히 재생되고 있습니다.', '짧은 영상의 배경음악으로 쓰이며 주말 재생이 늘었습니다.']

const months = Array.from({ length: 24 }, (_, index) => `m${index + 1}`)

const years = [0, 1].map(index => ({ id: `y${index + 1}`, label: `${2025 + index}년`, months: months.slice(index * 12, index * 12 + 12) }))

const columns = [
  { id: 'code', size: 160, initialPin: 'start' as const },
  { id: 'genre', size: 110, rowSpan: { kind: 'equal-adjacent' as const } },
  { id: 'title', size: 200, capabilities: ['edit' as const] },
  ...months.map(id => ({ id, size: 96 })),
  { id: 'sum', size: 120, initialPin: 'end' as const },
]

const headers = [
  { kind: 'group' as const, id: 'identity', label: '식별', children: [{ kind: 'column' as const, id: 'code', columnID: 'code' }] },
  { kind: 'group' as const, id: 'place', label: '분류', children: [
    { kind: 'column' as const, id: 'genre', columnID: 'genre' },
    { kind: 'column' as const, id: 'title', columnID: 'title' },
  ] },
  ...years.map(year => ({
    kind: 'group' as const, id: year.id, label: year.label,
    children: year.months.map(id => ({ kind: 'column' as const, id, columnID: id })),
  })),
  { kind: 'group' as const, id: 'totals', label: '합계', children: [{ kind: 'column' as const, id: 'sum', columnID: 'sum' }] },
]

const access = (start: number, size: number) => ({
  kind: 'window' as const,
  window: { start, size, total, revision: 0, requestGeneration: 0, pending: null },
})

// Saved titles; the rest of the 100,000 tracks are made when a block is requested.
const titles = new Map<string, string>()

const grid = useDataGrid({
  // The window and everything it retains are small; the 100,000 rows are never held at once.
  limits: { maxRetainedWindowRows: 1_000 },
  commitValue: ({ changes }) => {
    for (const { cell, value } of changes) titles.set(cell.rowID, String(value))
    grid.reload()
  },
  defaultAccessState: access(0, 100),
  defaultDetailExpansion: ['3', '12', '40'],
  source: request => {
    const { start, count } = request.access.kind === 'window' ? request.access : { start: 0, count: 100 }
    const rows = Array.from({ length: Math.max(0, Math.min(count, total - start)) }, (_, offset) => {
      const index = start + offset
      const cells: Record<string, string | number> = {
        code: `TR-${String(index + 1).padStart(6, '0')}`,
        genre: genres[Math.floor(index / 7) % genres.length]!,
        title: titles.get(String(index)) ?? `${heads[index % heads.length]} ${tails[Math.floor(index / heads.length) % tails.length]}`,
      }
      let sum = 0
      for (let month = 0; month < months.length; month += 1) {
        const value = ((index + 1) * (month + 3)) % 997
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

// The scroll position as a percentage of the list, shared with the slider that moves it.
const position = defineModel<number>('position', { default: 0 })

function scrollTarget(element: HTMLElement) {
  return (element.scrollHeight - element.clientHeight) * position.value / 100
}

watch(position, () => {
  const element = scrollport.value
  if (element && Math.abs(element.scrollTop - scrollTarget(element)) > 2) element.scrollTop = scrollTarget(element)
})

function follow(event: Event) {
  const element = event.currentTarget as HTMLElement
  const range = element.scrollHeight - element.clientHeight
  if (range > 0 && Math.abs(element.scrollTop - scrollTarget(element)) > 2) position.value = Math.round(element.scrollTop / range * 100)
}
</script>

<template>
  <div ref="scrollport" class="virtual-scroll" data-opus-tabular-scroll role="region" tabindex="0" aria-label="곡별 재생 수 스크롤" @scroll.passive="follow">
    <DataGrid.Provider>
      <DataGrid.Root aria-label="곡별 월간 재생 수" :on-command="virtual.onCommand">
        <DataGrid.Header>
          <DataGrid.HeaderRow>
            <DataGrid.ColumnHeader header="identity">식별</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader header="place">분류</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader v-for="year in years" :key="year.id" :header="year.id">{{ year.label }}</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader header="totals">합계</DataGrid.ColumnHeader>
          </DataGrid.HeaderRow>
          <DataGrid.HeaderRow>
            <DataGrid.ColumnHeader column="code">곡 번호</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="genre">장르</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="title">곡명</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader v-for="(month, index) in months" :key="month" :column="month" data-opus-tabular-align="end">{{ (index % 12) + 1 }}월</DataGrid.ColumnHeader>
            <DataGrid.ColumnHeader column="sum" data-opus-tabular-align="end">합계</DataGrid.ColumnHeader>
          </DataGrid.HeaderRow>
        </DataGrid.Header>
        <DataGrid.Body :virtual="virtual">
          <template #default="{ row, columns: shown }">
            <DataGrid.Cell v-for="column in shown" :key="column" :column="column"
              :data-opus-tabular-align="column === 'code' || column === 'genre' || column === 'title' ? undefined : 'end'"
              :data-opus-tabular-numeric="column === 'code' || column === 'genre' || column === 'title' ? undefined : ''"
            >
              <DataGrid.RowSelectionControl v-if="column === 'code'" name="track" :value="row.id" :aria-label="`${row.cells['title']} 선택`" />
              <DataGrid.DetailDisclosure v-if="column === 'code'" :aria-label="`${row.cells['title']} 상세`">
                <ChevronRight aria-hidden="true" />
              </DataGrid.DetailDisclosure>
              <template v-if="column === 'title'">
                <UITabularTextEditor column="title" required :aria-label="`${row.cells['code']} 곡명`" />
                <UITabularEditTrigger :aria-label="`${row.cells['code']} 곡명 편집`" @click="grid.dispatch({ type: 'begin-edit', cell: { rowID: row.id, columnID: 'title' } })">
                  {{ row.cells['title'] }}
                </UITabularEditTrigger>
              </template>
              <template v-else>{{ row.cells[column] }}</template>
            </DataGrid.Cell>
          </template>
          <template #detail="{ row }">
            <div class="virtual-detail" :style="{ '--lines': (Number(row.id) % 3) + 1 }">
              <p v-for="line in (Number(row.id) % 3) + 1" :key="line">{{ row.cells['title'] }}: {{ notes[line - 1] }}</p>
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
</style>
