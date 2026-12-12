<script setup lang="ts">
import { ref } from 'vue'
import { createInternalDriveTree, flattenInternalDriveTree } from '~/data/internal-subjects'
import Example from '../sources/tree-grid-edit.vue'

const rows = flattenInternalDriveTree(createInternalDriveTree()).filter(row => row.depth <= 1)
const renamed = ref('')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:renamed="renamed" :rows />
    <template #footer>
      <output>{{ renamed ? `마지막으로 바꾼 이름: ${renamed}` : '이름 옆의 버튼을 눌러 바꿔 보세요' }}</output>
    </template>
  </InternalExample>
</template>
