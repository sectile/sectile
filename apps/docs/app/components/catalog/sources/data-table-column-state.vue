<script lang="ts">
export const labels = { name: '이름', team: '팀', city: '근무지' } as const
</script>

<script setup lang="ts">
import { createDataTableComponents, createInitialTabularView, createTabularSource, useDataTable } from '@sectile/opus'
import { ref } from 'vue'

const members = [
  { kind: 'leaf', id: 'minji', cells: { name: '민지', team: '디자인', city: '서울' } },
  { kind: 'leaf', id: 'seojun', cells: { name: '서준', team: '개발', city: '부산' } },
] as const

const schema = { columns: [{ id: 'name', minSize: 100, maxSize: 260 }, { id: 'team', size: 120 }, { id: 'city', size: 120 }] }
const access = { kind: 'page', page: 1, itemsPerPage: 25, cursor: null } as const
const result = { rows: members, matchingLeafCount: members.length }

const initialState = { order: ['name', 'team', 'city'], hidden: [], pinnedStart: [], pinnedEnd: [] }
const initialSizes = { name: 140 }

// The application owns both values, so it can save them and hand them back later.
const columnState = ref<{ order: string[]; hidden: string[]; pinnedStart: string[]; pinnedEnd: string[] }>(structuredClone(initialState))
const columnSizeState = ref<Record<string, number>>({ ...initialSizes })
const saved = ref<string | null>(null)

const table = useDataTable({
  columnState,
  onColumnStateChange: state => { columnState.value = structuredClone(state) as typeof columnState.value },
  columnSizeState,
  onColumnSizeStateChange: sizes => { columnSizeState.value = { ...sizes.values } },
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  source: createTabularSource({ ...schema, source: { read: () => result } }),
  // The columns are known up front, so the owned state can be checked against them from the first render.
  initialView: createInitialTabularView({ access, schema, result }),
})

const summary = defineModel<string>('summary', { default: '저장한 상태 없음' })

function save() {
  saved.value = JSON.stringify({ state: columnState.value, sizes: columnSizeState.value })
  summary.value = `저장함: ${columnState.value.order.join(' > ')}, 이름 ${columnSizeState.value.name}px`
}

function restore() {
  if (saved.value === null) return
  const next = JSON.parse(saved.value) as { state: typeof columnState.value; sizes: Record<string, number> }
  columnState.value = next.state
  columnSizeState.value = next.sizes
  summary.value = `복원함: ${next.state.order.join(' > ')}, 이름 ${next.sizes.name}px`
}

const Table = createDataTableComponents(table)
</script>

<template>
  <div class="column-state">
    <div class="column-state__bar">
      <UIButton size="sm" variant="outline" @click="save">현재 열 상태 저장</UIButton>
      <UIButton size="sm" variant="outline" :disabled="saved === null" @click="restore">저장한 상태로 복원</UIButton>
    </div>
    <div data-opus-tabular-scroll tabindex="0" role="region" aria-label="열 상태 표 스크롤 영역">
      <Table.Provider>
        <Table.Root aria-label="열 상태" v-slot="{ columns }">
          <Table.Header>
            <Table.HeaderRow>
              <Table.ColumnHeader v-for="id in columns" :key="id" :column="id" reorderable>
                {{ labels[id] }}
                <Table.ColumnResizeHandle v-if="id === 'name'" :column="id" aria-label="이름 열 너비 조절" />
              </Table.ColumnHeader>
            </Table.HeaderRow>
          </Table.Header>
          <Table.Body v-slot="{ row }">
            <Table.Cell v-for="id in columns" :key="id" :column="id">{{ row.cells[id] }}</Table.Cell>
          </Table.Body>
        </Table.Root>
      </Table.Provider>
    </div>
  </div>
</template>

<style scoped>
.column-state {
  display: grid;
  gap: var(--opus-space-sm);
}

.column-state__bar {
  display: flex;
  flex-wrap: wrap;
  gap: var(--opus-space-xs);
}
</style>
