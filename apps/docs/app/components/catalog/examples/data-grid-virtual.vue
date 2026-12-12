<script setup lang="ts">
import { ref } from 'vue'
import Example, { total, number } from '../sources/data-grid-virtual.vue'

const rowCount = ref(0)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:row-count="rowCount" />
    <template #footer>
      <output>총 {{ number.format(total) }}행 중 {{ rowCount }}개 항목 렌더링</output>
    </template>
  </InternalExample>
</template>
