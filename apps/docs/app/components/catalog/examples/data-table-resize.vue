<script setup lang="ts">
import { ref } from 'vue'
import Example, { initialTitleWidth } from '../sources/data-table-resize.vue'

const titleWidth = ref(initialTitleWidth)
const rtl = ref(false)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="rtl" label="오른쪽에서 왼쪽으로 표시" size="sm" variant="outline" />
    </template>
    <Example v-model:title-width="titleWidth" :dir="rtl ? 'rtl' : 'ltr'" />
    <template #footer>
      <output>도서명 열 너비 {{ titleWidth }}px</output>
    </template>
  </InternalExample>
</template>
