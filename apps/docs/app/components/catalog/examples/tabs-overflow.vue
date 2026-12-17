<script setup lang="ts">
import { computed, ref } from 'vue'
import Example from '../sources/tabs-overflow.vue'

const selected = ref<string | null>('scroll')
const overflow = computed(() => selected.value === 'wrap' ? 'wrap' : 'scroll')
const scrollButtons = ref(false)
const options = [
  { value: 'scroll', label: '가장자리를 흐리게 하며 스크롤' },
  { value: 'wrap', label: '여러 줄로 나누기' },
]
const tab = ref('overview')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISelect v-model="selected" label="탭이 넘칠 때" size="sm" variant="outline" :options />
      <UISwitch v-model="scrollButtons" label="스크롤 버튼" size="sm" variant="outline" :disabled="overflow === 'wrap'" />
    </template>
    <div style="inline-size: 28rem; max-inline-size: 100%">
      <Example v-model="tab" :overflow :scroll-buttons />
    </div>
  </InternalExample>
</template>
