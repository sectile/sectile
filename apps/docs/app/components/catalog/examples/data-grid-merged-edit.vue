<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/data-grid-merged-edit.vue'

const message = ref('일정이나 장소 셀에서 Enter를 눌러 보세요.')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:message="message" />
    <template #footer>
      <output aria-live="polite">{{ message }}</output>
    </template>
  </InternalExample>
</template>
