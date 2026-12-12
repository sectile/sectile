<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/data-grid-detail-edit.vue'

const message = ref('수량을 고치면 아래 상세 영역도 같은 값을 보여 줍니다.')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:message="message" />
    <template #footer>
      <output aria-live="polite">{{ message }}</output>
    </template>
  </InternalExample>
</template>
