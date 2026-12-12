<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/data-table-edit.vue'

const message = ref('사용 여부를 바꿔 보세요. 결제는 서버가 거절합니다.')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:message="message" />
    <template #footer>
      <output aria-live="polite">{{ message }}</output>
    </template>
  </InternalExample>
</template>
