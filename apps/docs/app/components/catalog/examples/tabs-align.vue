<script setup lang="ts">
import { computed, ref } from 'vue'
import Example from '../sources/tabs-align.vue'

const selected = ref<string | null>('start')
const align = computed(() => selected.value === 'center' || selected.value === 'end' ? selected.value : 'start')
const options = [
  { value: 'start', label: '앞쪽' },
  { value: 'center', label: '가운데' },
  { value: 'end', label: '뒤쪽' },
]
const tab = ref('daily')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISelect v-model="selected" label="탭 위치" size="sm" variant="outline" :options />
    </template>
    <Example v-model="tab" :align />
  </InternalExample>
</template>
