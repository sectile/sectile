<script lang="ts">
// The columns a person can show or hide, in the order the visibility list offers them.
export const columns = [
  { id: 'callNumber', label: '청구기호' },
  { id: 'title', label: '도서명' },
  { id: 'author', label: '저자' },
  { id: 'category', label: '분류' },
  { id: 'publishedYear', label: '출판연도' },
  { id: 'branch', label: '소장 도서관' },
  { id: 'status', label: '대출 상태' },
  { id: 'loanCount', label: '누적 대출' },
] as const
</script>

<script setup lang="ts">
import { createDataTableComponents, useDataTable } from '@sectile/opus'
import { computed, watch } from 'vue'

type Options = NonNullable<Parameters<typeof useDataTable>[0]>

// `source` answers each page; `initialView` names the columns that start visible.
const { source, initialView } = defineProps<{
  source: Options['source']
  initialView: Options['initialView']
}>()

const table = useDataTable({
  source,
  initialView,
  defaultAccessState: { kind: 'page', page: 1, itemsPerPage: 8, visibleRowCount: null, pagination: null },
})
const DataTable = createDataTableComponents(table)

const labels = Object.fromEntries(columns.map(({ id, label }) => [id, label])) as Record<string, string>
const numeric = new Set(['publishedYear', 'loanCount'])

// The table's projection lists the visible columns in display order.
const shown = computed(() => {
  void table.snapshot.value
  const { start, center, end } = table.getProjection().columns
  return [...start, ...center, ...end]
})

const visibleCount = defineModel<number>('visibleCount', { default: 0 })

watch(() => shown.value.length, count => { visibleCount.value = count }, { immediate: true })

// The page binds `<UITabularColumnVisibility :controller="table" :columns />` in its toolbar.
defineExpose({ table })
</script>

<template>
  <div class="catalog" data-opus-tabular-scroll role="region" aria-label="소장 도서 스크롤 영역" tabindex="0">
    <DataTable.Provider>
      <DataTable.Root aria-label="소장 도서" v-slot="{ columns: visible }">
        <DataTable.Header>
          <DataTable.HeaderRow>
            <DataTable.ColumnHeader v-for="id in visible" :key="id" :column="id" :data-opus-tabular-align="numeric.has(id) ? 'end' : undefined">
              {{ labels[id] }}
            </DataTable.ColumnHeader>
          </DataTable.HeaderRow>
        </DataTable.Header>
        <DataTable.Body v-slot="{ row }">
          <DataTable.Cell v-for="id in visible" :key="id" :column="id" :data-opus-tabular-align="numeric.has(id) ? 'end' : undefined"
            :data-opus-tabular-numeric="numeric.has(id) ? '' : undefined">
            {{ id === 'loanCount' ? `${row.cells[id]}회` : row.cells[id] }}
          </DataTable.Cell>
        </DataTable.Body>
      </DataTable.Root>
    </DataTable.Provider>
  </div>
</template>
