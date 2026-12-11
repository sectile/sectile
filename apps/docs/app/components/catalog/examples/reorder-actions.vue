<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/reorder-actions.vue'

const status = ref('')
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:status="status" />
    <template #footer>
      <output class="reorder-actions__status">{{ status }}</output>
    </template>
  </PlaygroundExample>
</template>

<style scoped>
.reorder-actions__status {
  min-block-size: 1.5em;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body-sm);
}
</style>
