<script setup lang="ts">
import { ref } from 'vue'
import Example from './sources/context-menu.vue'

const status = ref('실행한 명령 없음')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:status="status" />
    <template #footer>
      <output>{{ status }}</output>
    </template>
  </InternalExample>
</template>
