<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/data-grid-edit-conflict.vue'

const message = ref('담당자 편집 버튼을 누른 뒤 서버 값을 바꿔 보세요.')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:message="message" />
    <template #footer>
      <output aria-live="polite">{{ message }}</output>
    </template>
  </InternalExample>
</template>
