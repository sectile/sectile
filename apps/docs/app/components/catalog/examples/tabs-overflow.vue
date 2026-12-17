<script setup lang="ts">
import { computed, ref } from 'vue'
import Example from '../sources/tabs-overflow.vue'

type Overflow = 'scroll' | 'buttons' | 'wrap'

const selected = ref<string | null>('scroll')
const overflow = computed<Overflow>(() => selected.value === 'buttons' || selected.value === 'wrap' ? selected.value : 'scroll')
const options = [
  { value: 'scroll', label: '가장자리를 흐리게 하며 스크롤' },
  { value: 'buttons', label: '스크롤 버튼' },
  { value: 'wrap', label: '여러 줄로 나누기' },
]
const tab = ref('overview')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISelect v-model="selected" label="탭이 넘칠 때" size="sm" variant="outline" :options />
    </template>
    <div style="inline-size: 28rem; max-inline-size: 100%">
      <Example v-model="tab" :overflow />
    </div>
  </InternalExample>
</template>
