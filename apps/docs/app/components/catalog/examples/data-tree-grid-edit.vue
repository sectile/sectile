<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/data-tree-grid-edit.vue'

const saved = ref('')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:saved="saved" />
    <template #footer>
      <output>{{ saved ? `저장한 담당자 ${saved}` : "" }}</output>
    </template>
  </InternalExample>
</template>
