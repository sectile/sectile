<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/popover-anchor-hidden.vue'

const policy = ref<'keep' | 'hide' | 'close'>('hide')
const policies = [
  { value: 'hide', label: '숨기기' },
  { value: 'close', label: '닫기' },
  { value: 'keep', label: '그대로 두기' },
] as const
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIRadioGroup v-model="policy" size="sm" orientation="horizontal" aria-label="기준 요소가 가려질 때" :options="policies" />
    </template>
    <Example :when-anchor-hidden="policy" />
  </InternalExample>
</template>
