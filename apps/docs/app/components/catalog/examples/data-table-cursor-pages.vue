<script setup lang="ts">
import { ref } from 'vue'
import Example, { loadedPage } from '../sources/data-table-cursor-pages.vue'

const page = ref<number>()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:page="page" />
    <template #footer>
      <output aria-live="polite">{{ loadedPage(page) }} · 전체 건수 모름</output>
    </template>
  </InternalExample>
</template>
