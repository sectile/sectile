<script lang="ts">
export const labels = { title: '도서명', author: '저자', branch: '소장 도서관' } as const

export interface ColumnState {
  order: string[]
  hidden: string[]
  pinnedStart: string[]
  pinnedEnd: string[]
}

export const initialState: ColumnState = { order: ['title', 'author', 'branch'], hidden: [], pinnedStart: [], pinnedEnd: [] }
export const initialSizes: Record<string, number> = { title: 200 }
</script>

<script setup lang="ts">
import { createDataTableComponents, createInitialTabularView, createTabularSource, useDataTable, type TabularSourceResult } from '@sectile/opus'

type Row = Extract<TabularSourceResult['rows'][number], { readonly kind: 'leaf' }>

const { rows } = defineProps<{ rows: readonly Row[] }>()

// The application owns both values, so it can save them and hand them back later.
const columnState = defineModel<ColumnState>('columnState', { default: () => structuredClone(initialState) })
const columnSizeState = defineModel<Record<string, number>>('columnSizeState', { default: () => ({ ...initialSizes }) })

// What the application saved, as it would keep it in storage; null until the first save.
const saved = defineModel<string | null>('saved', { default: null })

function save() {
  saved.value = JSON.stringify({ state: columnState.value, sizes: columnSizeState.value })
}

function restore() {
  if (saved.value === null) return
  const next = JSON.parse(saved.value) as { state: ColumnState; sizes: Record<string, number> }
  columnState.value = next.state
  columnSizeState.value = next.sizes
}

const schema = { columns: [{ id: 'title', minSize: 120, maxSize: 320 }, { id: 'author', size: 120 }, { id: 'branch', size: 160 }] }
const access = { kind: 'page', page: 1, itemsPerPage: 25, cursor: null } as const
const result = { rows, matchingLeafCount: rows.length }

const table = useDataTable({
  columnState,
  onColumnStateChange: state => { columnState.value = structuredClone(state) as ColumnState },
  columnSizeState,
  onColumnSizeStateChange: sizes => { columnSizeState.value = { ...sizes.values } },
  defaultAccessState: { ...access, visibleRowCount: null, pagination: null },
  source: createTabularSource({ ...schema, source: { read: () => result } }),
  // The columns are known up front, so the owned state can be checked against them from the first render.
  initialView: createInitialTabularView({ access, schema, result }),
})

const DataTable = createDataTableComponents(table)
</script>

<template>
  <div class="column-state-actions">
    <UIButton size="sm" variant="outline" @click="save">현재 열 상태 저장</UIButton>
    <UIButton size="sm" variant="outline" :disabled="saved === null" @click="restore">저장한 상태로 복원</UIButton>
  </div>
  <div data-opus-tabular-scroll tabindex="0" role="region" aria-label="열 상태 표 스크롤 영역">
    <DataTable.Provider>
      <DataTable.Root aria-label="열 상태" v-slot="{ columns }">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader v-for="id in columns" :key="id" :column="id" reorderable>
              {{ labels[id as keyof typeof labels] }}
              <DataTable.ColumnResizeHandle v-if="id === 'title'" :column="id" :aria-label="`${labels.title} 열 너비 조절`" />
            </DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body v-slot="{ row }">
          <DataTable.Cell v-for="id in columns" :key="id" :column="id">{{ row.cells[id] }}</DataTable.Cell>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
  </div>
</template>

<style scoped>
.column-state-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--opus-space-sm);
  margin-block-end: var(--opus-space-sm);
}
</style>
