<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/data-table-detail-state.vue'

const ids = ['T-101', 'T-102', 'T-103']
const opened = ref<readonly string[]>(['T-102'])
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="opened = ids">모두 펼치기</UIButton>
      <UIButton size="sm" variant="outline" @click="opened = []">모두 접기</UIButton>
    </template>
    <Example v-model:opened="opened" />
    <template #footer>
      <output aria-live="polite">저장할 상태: {{ JSON.stringify(opened) }}</output>
    </template>
  </InternalExample>
</template>
