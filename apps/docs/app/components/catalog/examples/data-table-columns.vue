<script setup lang="ts">
import { ref } from 'vue'
import Example, { columns } from '../sources/data-table-columns.vue'

const visibleCount = ref(columns.length)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:visible-count="visibleCount" />
    <template #footer><output>{{ visibleCount }}개 열 표시</output></template>
  </InternalExample>
</template>
