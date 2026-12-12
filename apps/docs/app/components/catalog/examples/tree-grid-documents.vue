<script setup lang="ts">
import { computed, ref } from 'vue'
import { createInternalDriveTree, flattenInternalDriveTree } from '~/data/internal-subjects'
import Example from '../sources/tree-grid-documents.vue'

const rows = flattenInternalDriveTree(createInternalDriveTree())
const folders = rows.filter(row => row.kind === '폴더').map(row => row.id)
const expanded = ref<readonly string[]>(['drive-001'])

// The static TreeGrid has no controller, so the switch writes the application's own list of open folders.
const allOpen = computed({
  get: () => folders.every(id => expanded.value.includes(id)),
  set: open => { expanded.value = open ? folders : [] },
})
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="allOpen" label="모든 폴더 펼치기" size="sm" variant="outline" />
    </template>
    <Example v-model:expanded="expanded" :rows />
    <template #footer>
      <output aria-live="polite">폴더 {{ folders.length }}개 중 {{ expanded.length }}개를 펼쳤습니다</output>
    </template>
  </InternalExample>
</template>
