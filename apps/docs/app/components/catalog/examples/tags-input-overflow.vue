<script setup lang="ts">
import { computed, ref } from 'vue'
import Example from '../sources/tags-input-overflow.vue'

const options = [
  { value: 'wrap', label: '여러 줄로 표시' },
  { value: 'scroll', label: '한 줄에서 스크롤' },
] as const

const selected = ref<string | null>('wrap')
const overflow = computed(() => options.find(option => option.value === selected.value)?.value ?? 'wrap')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISelect v-model="selected" label="넘치는 방식" size="sm" variant="outline" :options />
    </template>
    <Example :overflow />
  </InternalExample>
</template>
