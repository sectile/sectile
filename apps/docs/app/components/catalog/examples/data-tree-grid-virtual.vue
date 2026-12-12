<script setup lang="ts">
import { ref } from 'vue'
import Example, { childCount, groupCount, number } from '../sources/data-tree-grid-virtual.vue'

const rowCount = ref(0)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:row-count="rowCount" />
    <template #footer>
      <output>그룹 {{ number.format(groupCount) }}개, 하위 행 {{ number.format(groupCount * childCount) }}개 중 {{ rowCount }}개 항목 렌더링</output>
    </template>
  </InternalExample>
</template>
