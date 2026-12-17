<script setup lang="ts">
import { ref } from 'vue'
import Example, { codeOf, itemCount } from '../sources/virtual-grid-live-stock.vue'

const incoming = ref(0)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:incoming="incoming" />
    <template #footer><output aria-live="polite">{{ incoming ? `${codeOf(incoming)} 품목에 18개 입고됨` : `품목 ${itemCount}개` }}</output></template>
  </InternalExample>
</template>
