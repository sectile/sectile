<script setup lang="ts">
import { ref } from 'vue'
import Example, { alignments } from './sources/toggle-group.vue'

const value = ref<string | null>('left')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model="value" />
    <template #footer>
      <output>{{ alignments.find(option => option.value === value)?.label ?? '선택 없음' }}</output>
    </template>
  </InternalExample>
</template>
