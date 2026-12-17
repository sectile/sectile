<script setup lang="ts">
import Example from '../sources/toast-action.vue'

const archived = defineModel<boolean>('archived', { default: false })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" preview-inline-size="26rem">
    <Example v-model:archived="archived" />
    <template #footer>
      <output>문서 위치:{{ archived ? '보관함' : '작업 목록' }}</output>
    </template>
  </InternalExample>
</template>
