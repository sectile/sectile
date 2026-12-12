<script setup lang="ts">
import { ref } from 'vue'
import Example, { initialOrder, labels } from '../sources/data-table-reorder-columns.vue'

const order = ref([...initialOrder])
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:order="order" />
    <template #footer>
      <output>열 순서 {{ order.map(id => labels[id as keyof typeof labels]).join(' > ') }}</output>
    </template>
  </InternalExample>
</template>
