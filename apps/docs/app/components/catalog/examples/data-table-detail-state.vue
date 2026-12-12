<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import Example from '../sources/data-table-detail-state.vue'

const opened = ref<readonly string[]>(['BK-102'])
const example = useTemplateRef('example')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UITabularExpandAll v-if="example?.table" :controller="example.table" target="details" />
    </template>
    <Example ref="example" v-model:opened="opened" />
    <template #footer>
      <output aria-live="polite">저장할 상태: {{ JSON.stringify(opened) }}</output>
    </template>
  </InternalExample>
</template>
