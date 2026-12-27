<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/listbox-multiple.vue'

const selected = ref<readonly string[]>([])
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:selected="selected" />
    <template #footer>
      <output>선택 {{ selected.join(', ') || '없음' }}</output>
    </template>
  </InternalExample>
</template>
