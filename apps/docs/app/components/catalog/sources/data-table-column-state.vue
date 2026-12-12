<script lang="ts">
export const labels = { title: '도서명', author: '저자', branch: '소장 도서관' } as const
</script>

<script setup lang="ts">
import { createDataTableComponents, createInitialTabularView, createTabularSource, useDataTable } from '@sectile/opus'
import { ref } from 'vue'

const books = [
  { kind: 'leaf', id: 'b1', cells: { title: '새벽의 도서관', author: '김해든', branch: '중앙도서관' } },
  { kind: 'leaf', id: 'b2', cells: { title: '골목길 지도 읽기', author: '윤다온', branch: '동백분관' } },
] as const

const schema = { columns: [{ id: 'title', minSize: 100, maxSize: 260 }, { id: 'author', size: 120 }, { id: 'branch', size: 120 }] }
const access = { kind: 'page', page: 1, itemsPerPage: 25, cursor: null } as const
const result = { rows: books, matchingLeafCount: books.length }

const initialState = { order: ['title', 'author', 'branch'], hidden: [], pinnedStart: [], pinnedEnd: [] }
const initialSizes = { title: 140 }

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
  summary.value = `저장함: ${columnState.value.order.join(' > ')}, 도서명 ${columnSizeState.value.title}px`
}

function restore() {
  if (saved.value === null) return
  const next = JSON.parse(saved.value) as { state: typeof columnState.value; sizes: Record<string, number> }
  columnState.value = next.state
  columnSizeState.value = next.sizes
  summary.value = `복원함: ${next.state.order.join(' > ')}, 도서명 ${next.sizes.title}px`
}

const DataTable = createDataTableComponents(table)
</script>

<template>
  <div class="column-state">
    <div class="column-state__bar">
      <UIButton size="sm" variant="outline" @click="save">현재 열 상태 저장</UIButton>
      <UIButton size="sm" variant="outline" :disabled="saved === null" @click="restore">저장한 상태로 복원</UIButton>
    </div>
    <div data-opus-tabular-scroll tabindex="0" role="region" aria-label="열 상태 표 스크롤 영역">
      <DataTable.Provider>
        <DataTable.Root aria-label="열 상태" v-slot="{ columns }">
          <DataTable.Header>
            <DataTable.HeaderRow>
              <DataTable.ColumnHeader v-for="id in columns" :key="id" :column="id" reorderable>
                {{ labels[id] }}
                <DataTable.ColumnResizeHandle v-if="id === 'title'" :column="id" aria-label="도서명 열 너비 조절" />
              </DataTable.ColumnHeader>
            </DataTable.HeaderRow>
          </DataTable.Header>
          <DataTable.Body v-slot="{ row }">
            <DataTable.Cell v-for="id in columns" :key="id" :column="id">{{ row.cells[id] }}</DataTable.Cell>
          </DataTable.Body>
        </DataTable.Root>
      </DataTable.Provider>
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
