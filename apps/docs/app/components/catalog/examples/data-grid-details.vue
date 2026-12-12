<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/data-grid-details.vue'

const confirmed = ref<readonly string[]>([])
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example @confirm="id => { if (!confirmed.includes(id)) confirmed = [...confirmed, id] }" />
    <template #footer>
      <output aria-live="polite">{{ confirmed.length ? `확인한 주문: ${confirmed.join(', ')}` : '아직 확인한 주문이 없습니다.' }}</output>
    </template>
  </InternalExample>
</template>
