<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/data-table-column-state.vue'

const summary = ref('저장한 상태 없음')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:summary="summary" />
    <template #footer>
      <output>{{ summary }}</output>
    </template>
  </InternalExample>
</template>
