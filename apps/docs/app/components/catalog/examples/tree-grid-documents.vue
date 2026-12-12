<script setup lang="ts">
import { ref } from 'vue'
import { createInternalDriveTree, flattenInternalDriveTree } from '~/data/internal-subjects'
import Example from '../sources/tree-grid-documents.vue'

const rows = flattenInternalDriveTree(createInternalDriveTree())
const folders = rows.filter(row => row.kind === '폴더').map(row => row.id)
const expanded = ref<readonly string[]>(['drive-001'])
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="expanded = folders">모두 펼치기</UIButton>
      <UIButton size="sm" variant="outline" @click="expanded = []">모두 접기</UIButton>
    </template>
    <Example v-model:expanded="expanded" :rows />
    <template #footer>
      <output>폴더 {{ folders.length }}개 중 {{ expanded.length }}개를 펼쳤습니다</output>
    </template>
  </InternalExample>
</template>
