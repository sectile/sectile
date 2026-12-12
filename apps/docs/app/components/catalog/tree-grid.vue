<script setup lang="ts">
import { createInternalDriveTree, flattenInternalDriveTree } from '~/data/internal-subjects'
import Example from './sources/tree-grid.vue'

const rows = flattenInternalDriveTree(createInternalDriveTree())
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example :rows />
    <template #footer>
      <output>드라이브 항목 {{ rows.length }}개, 폴더 {{ rows.filter(row => row.kind === '폴더').length }}개</output>
    </template>
  </InternalExample>
</template>
