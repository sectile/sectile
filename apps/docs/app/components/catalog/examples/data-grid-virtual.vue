<script setup lang="ts">
import { ref } from 'vue'
import Example, { total, number } from '../sources/data-grid-virtual.vue'

const rowCount = ref(0)
const position = ref(0)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISlider label="스크롤 위치" size="sm" min="0" max="100" step="1" :model-value="String(position)" @update:model-value="value => { position = Number(value) }" />
    </template>
    <Example v-model:row-count="rowCount" v-model:position="position" />
    <template #footer>
      <output>총 {{ number.format(total) }}행 중 {{ rowCount }}개 항목 렌더링, 스크롤 위치 {{ position }}%</output>
    </template>
  </InternalExample>
</template>
