<script setup lang="ts">
import { ref } from 'vue'
import { createInternalDriveTree, flattenInternalDriveTree } from '~/data/internal-subjects'
import Example from '../sources/tree-grid-documents.vue'

const rows = flattenInternalDriveTree(createInternalDriveTree())
const folderCount = rows.filter(row => row.kind === '폴더').length
const expanded = ref<readonly string[]>(['drive-001'])
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:expanded="expanded" :rows />
    <template #footer>
      <output aria-live="polite">폴더 {{ folderCount }}개 중 {{ expanded.length }}개를 펼쳤습니다</output>
    </template>
  </InternalExample>
</template>
