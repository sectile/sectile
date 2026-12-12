<script setup lang="ts">
import { computed, ref } from 'vue'
import { createInternalLibraryTitles } from '~/data/internal-subjects'
import { internalLeafRows } from '~/utils/internal-preview-harness'
import Example, { initialSizes, initialState, labels, type ColumnState } from '../sources/data-table-column-state.vue'

const rows = internalLeafRows(createInternalLibraryTitles(6))

const columnState = ref<ColumnState>(structuredClone(initialState))
const columnSizeState = ref<Record<string, number>>({ ...initialSizes })

// The application keeps what it saved; restoring writes it back into the values the table is controlled by.
const saved = ref<string | null>(null)

const current = computed(() => `${columnState.value.order.map(id => labels[id as keyof typeof labels]).join(' > ')}, 도서명 ${columnSizeState.value.title ?? initialSizes.title}px`)
const summary = ref('저장한 상태 없음')

function save() {
  saved.value = JSON.stringify({ state: columnState.value, sizes: columnSizeState.value })
  summary.value = `저장함: ${current.value}`
}

function restore() {
  if (saved.value === null) return
  const next = JSON.parse(saved.value) as { state: ColumnState; sizes: Record<string, number> }
  columnState.value = next.state
  columnSizeState.value = next.sizes
  summary.value = `복원함: ${current.value}`
}
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="save">현재 열 상태 저장</UIButton>
      <UIButton size="sm" variant="outline" :disabled="saved === null" @click="restore">저장한 상태로 복원</UIButton>
    </template>
    <Example v-model:column-state="columnState" v-model:column-size-state="columnSizeState" :rows />
    <template #footer>
      <output aria-live="polite">{{ summary }}</output>
    </template>
  </InternalExample>
</template>
