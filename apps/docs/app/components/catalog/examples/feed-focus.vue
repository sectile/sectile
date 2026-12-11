<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/feed-focus.vue'

const status = ref('')
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:status="status" />
    <template #footer>
      <output class="feed-demo__status">{{ status }}</output>
    </template>
  </PlaygroundExample>
</template>

<style scoped>
.feed-demo__status {
  margin: 0;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
}

.feed-demo__status:empty {
  position: absolute;
}
</style>
