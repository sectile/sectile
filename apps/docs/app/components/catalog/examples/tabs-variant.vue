<script setup lang="ts">
import { computed, ref } from 'vue'
import Example from '../sources/tabs-variant.vue'

const options = [
  { value: 'underline', label: '선택한 탭 아래에 줄' },
  { value: 'soft', label: '옅은 바탕에 올린 탭' },
] as const

const selected = ref<string | null>('underline')
const variant = computed(() => options.find(option => option.value === selected.value)?.value ?? 'underline')
const tab = ref('overview')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISelect v-model="selected" label="탭 모양" size="sm" variant="outline" :options />
    </template>
    <Example v-model="tab" :variant />
  </InternalExample>
</template>
