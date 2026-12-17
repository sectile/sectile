<script setup lang="ts">
import { computed, ref } from 'vue'
import Example from '../sources/tabs-overflow.vue'

const selected = ref<string | null>('scroll')
const vertical = ref(false)
// 세로 탭은 줄바꿈 없이 스크롤만 합니다.
const overflow = computed(() => selected.value === 'wrap' && !vertical.value ? 'wrap' : 'scroll')
const orientation = computed(() => vertical.value ? 'vertical' : 'horizontal')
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
      <UISelect v-model="selected" label="탭이 넘칠 때" size="sm" variant="outline" :options :disabled="vertical" />
      <UISwitch v-model="scrollButtons" label="스크롤 버튼" size="sm" variant="outline" :disabled="overflow === 'wrap'" />
      <UISwitch v-model="vertical" label="세로 탭" size="sm" variant="outline" />
    </template>
    <div :style="vertical ? 'inline-size: 28rem; max-inline-size: 100%; block-size: 14rem' : 'inline-size: 28rem; max-inline-size: 100%'">
      <Example v-model="tab" :overflow :scroll-buttons :orientation :style="vertical ? 'block-size: 100%' : undefined" />
    </div>
  </InternalExample>
</template>
