<script setup lang="ts">
import { ref } from 'vue'
import { initialOrder, labels } from '../sources/data-table-reorder-columns.vue'
import Example from '../sources/data-table-reorder-columns.host.vue'

const order = ref([...initialOrder])
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:order="order" />
    <template #footer>
      <output aria-live="polite">열 순서 {{ order.map(id => labels[id as keyof typeof labels]).join(' > ') }}</output>
    </template>
  </InternalExample>
</template>
