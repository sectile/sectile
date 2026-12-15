<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/data-table-detail-state.host.vue'

const opened = ref<readonly string[]>(['BK-102'])
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:opened="opened" />
    <template #footer>
      <output aria-live="polite">저장할 상태: {{ JSON.stringify(opened) }}</output>
    </template>
  </InternalExample>
</template>
