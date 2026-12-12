<script setup lang="ts">
import { ref } from 'vue'
import { createInternalDriveTree, flattenInternalDriveTree } from '~/data/internal-subjects'
import Example from '../sources/tree-grid-headers.vue'

// Two levels keep the example to what the header parts show.
const rows = flattenInternalDriveTree(createInternalDriveTree()).filter(row => row.depth <= 1)
const names = new Map(rows.map(row => [row.id, row.name]))
const columns: Readonly<Record<string, string>> = { name: '이름', size: '크기', shared: '공유' }

const highlighted = ref<string | null>(null)
function describe(id: string | null) {
  if (id === null) return '셀을 누르거나 방향키로 이동해 보세요'
  const [rowID, column] = id.split(':') as [string, string]
  return `${names.get(rowID)}의 ${columns[column]} 셀`
}
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:highlighted="highlighted" :rows />
    <template #footer>
      <output aria-live="polite">{{ describe(highlighted) }}</output>
    </template>
  </InternalExample>
</template>
