<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/checkbox-group-submit.vue'

// null until the first submission, so an empty submission reads differently from none.
const submitted = ref<string[] | null>(null)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }" preview-inline-size="26rem">
    <Example @update:result="submitted = $event" />
    <template #footer>
      <output>{{ submitted === null ? '' : submitted.length ? submitted.join(', ') : '선택 없음' }}</output>
    </template>
  </InternalExample>
</template>
