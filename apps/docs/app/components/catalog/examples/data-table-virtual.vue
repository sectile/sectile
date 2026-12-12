<script setup lang="ts">
import { ref } from 'vue'
import Example, { total, number } from '../sources/data-table-virtual.vue'

const rowCount = ref(0)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:row-count="rowCount" />
    <template #footer>
      <output>소장 자료 {{ number.format(total) }}건 중 {{ rowCount }}행 렌더링</output>
    </template>
  </InternalExample>
</template>
