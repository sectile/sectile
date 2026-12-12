<script setup lang="ts">
import { ref } from 'vue'
import Example, { initialFilenameWidth } from '../sources/data-table-resize.vue'

const filenameWidth = ref(initialFilenameWidth)
const rtl = ref(false)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="rtl" label="오른쪽에서 왼쪽으로 표시" size="sm" variant="outline" />
    </template>
    <Example v-model:filename-width="filenameWidth" :dir="rtl ? 'rtl' : 'ltr'" />
    <template #footer>
      <output>파일명 열 너비 {{ filenameWidth }}px</output>
    </template>
  </InternalExample>
</template>
