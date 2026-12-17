<script setup lang="ts">
import { computed, ref } from 'vue'
import Example from '../sources/tabs-distribute.vue'

const options = [
  { value: 'start', label: '앞쪽' },
  { value: 'center', label: '가운데' },
  { value: 'end', label: '뒤쪽' },
  { value: 'equal', label: '너비를 똑같이 채우기' },
  { value: 'grow', label: '글자 너비에 맞춰 채우기' },
] as const

const selected = ref<string | null>('start')
const distribute = computed(() => options.find(option => option.value === selected.value)?.value ?? 'start')
const tab = ref('daily')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISelect v-model="selected" label="탭 분배" size="sm" variant="outline" :options />
    </template>
    <Example v-model="tab" :distribute />
  </InternalExample>
</template>
