<script setup lang="ts">
import { ref } from 'vue'
import Example, { binCode } from '../sources/virtual-spatial-jump.vue'

const current = ref<number>()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:current="current" />
    <template #footer>
      <output aria-live="polite">{{ current ? `선반 ${binCode(current)} 위치` : '창고 선반 6,000개' }}</output>
    </template>
  </InternalExample>
</template>
