<script lang="ts">
export const labels = { title: '도서명', author: '저자', category: '분류', branch: '소장 도서관' } as const
export const initialOrder = ['title', 'author', 'category', 'branch']
</script>

<script setup lang="ts">
import { createDataTableComponents, createTabularSource, useDataTable } from '@sectile/opus'

const books = [
  { kind: 'leaf', id: 'b1', cells: { title: '새벽의 도서관', author: '김해든', category: '문학', branch: '중앙도서관' } },
  { kind: 'leaf', id: 'b2', cells: { title: '골목길 지도 읽기', author: '윤다온', category: '사회과학', branch: '동백분관' } },
  { kind: 'leaf', id: 'b3', cells: { title: '바다를 건너는 새', author: '한서윤', category: '자연과학', branch: '물빛분관' } },
] as const

const order = defineModel<string[]>('order', { default: () => [...initialOrder] })

const table = useDataTable({
  onColumnStateChange: state => { order.value = state.order.filter(id => !state.hidden.includes(id)) },
  source: createTabularSource({
    columns: [{ id: 'title', size: 140 }, { id: 'author', size: 120 }, { id: 'category', size: 120 }, { id: 'branch', size: 140 }],
    source: { read: () => ({ rows: books }) },
  }),
})

const DataTable = createDataTableComponents(table)

// The page binds `<UITabularColumnVisibility :controller="table" :columns />` in its toolbar to bring back a hidden column.
defineExpose({ table })
</script>

<template>
  <div data-opus-tabular-scroll tabindex="0" role="region" aria-label="도서 표 스크롤 영역">
    <DataTable.Provider>
      <DataTable.Root aria-label="도서" v-slot="{ columns }">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader v-for="id in columns" :key="id" v-slot="{ columnState }" :column="id" reorderable>
              <span class="member-heading">
                {{ labels[id] }}
                <UITabularColumnMenu :column="id" :label="labels[id]" :column-state="columnState" :controller="table" />
              </span>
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
.member-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-xs);
  min-inline-size: 0;
}
</style>
