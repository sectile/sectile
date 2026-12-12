<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/data-table-inline-details.vue'

const opened = ref<readonly string[]>(['BK-027'])
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:opened="opened" />
    <template #footer>
      <output aria-live="polite">펼친 상세 {{ opened.length }}개{{ opened.length ? `: ${opened.join(', ')}` : '' }}</output>
    </template>
  </InternalExample>
</template>
