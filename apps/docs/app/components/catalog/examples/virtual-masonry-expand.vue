<script setup lang="ts">
import { computed, ref } from 'vue'
import Example, { notes } from '../sources/virtual-masonry-expand.vue'

const expanded = ref<number>()

const expandedTitle = computed(() => notes.find(note => note.id === expanded.value)?.title)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:expanded="expanded" />
    <template #footer>
      <output aria-live="polite">{{ expandedTitle ? `열린 메모: ${expandedTitle}` : '열린 메모 없음' }}</output>
    </template>
  </InternalExample>
</template>
