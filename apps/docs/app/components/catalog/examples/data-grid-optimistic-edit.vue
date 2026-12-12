<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/data-grid-optimistic-edit.vue'

const message = ref('재고를 고쳐 보세요. 100을 넘는 값은 서버가 거절합니다.')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:message="message" />
    <template #footer>
      <output aria-live="polite">{{ message }}</output>
    </template>
  </InternalExample>
</template>
