<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { selectInternalSampleFiles } from '~/utils/internal-sample-files'
import Example from '../sources/file-input-reject.vue'

const example = useTemplateRef('example')

function sample(name: string, bytes: number) {
  selectInternalSampleFiles(example.value, [new File(['a'.repeat(bytes)], name, { type: 'text/plain' })])
}
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="sample('회의록 요약.txt', 600)">600 B 선택</UIButton>
      <UIButton size="sm" variant="outline" @click="sample('회의록 전문.txt', 2048)">2 KB 선택</UIButton>
    </template>
    <Example ref="example" />
  </InternalExample>
</template>
