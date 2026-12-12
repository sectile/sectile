<script lang="ts">
export const labels = { name: '이름', team: '팀', role: '역할', city: '근무지' } as const
export const initialOrder = ['name', 'team', 'role', 'city']
</script>

<script setup lang="ts">
import { createDataTableComponents, createTabularSource, useDataTable } from '@sectile/opus'

const members = [
  { kind: 'leaf', id: 'minji', cells: { name: '민지', team: '디자인', role: '리드', city: '서울' } },
  { kind: 'leaf', id: 'seojun', cells: { name: '서준', team: '개발', role: '엔지니어', city: '부산' } },
  { kind: 'leaf', id: 'jiwoo', cells: { name: '지우', team: '운영', role: '매니저', city: '제주' } },
] as const

const order = defineModel<string[]>('order', { default: () => [...initialOrder] })

const table = useDataTable({
  onColumnStateChange: state => { order.value = state.order.filter(id => !state.hidden.includes(id)) },
  source: createTabularSource({
    columns: [{ id: 'name', size: 120 }, { id: 'team', size: 120 }, { id: 'role', size: 120 }, { id: 'city', size: 120 }],
    source: { read: () => ({ rows: members }) },
  }),
})

const Table = createDataTableComponents(table)
</script>

<template>
  <div data-opus-tabular-scroll tabindex="0" role="region" aria-label="팀원 표 스크롤 영역">
    <Table.Provider>
      <Table.Root aria-label="팀원" v-slot="{ columns }">
        <Table.Header>
          <Table.HeaderRow>
            <Table.ColumnHeader v-for="id in columns" :key="id" v-slot="{ columnState }" :column="id" reorderable>
              <span class="member-heading">
                {{ labels[id] }}
                <UITabularColumnMenu :column="id" :label="labels[id]" :column-state="columnState" :controller="table" />
              </span>
            </Table.ColumnHeader>
          </Table.HeaderRow>
        </Table.Header>
        <Table.Body v-slot="{ row }">
          <Table.Cell v-for="id in columns" :key="id" :column="id">{{ row.cells[id] }}</Table.Cell>
        </Table.Body>
      </Table.Root>
    </Table.Provider>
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
