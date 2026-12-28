<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { selectInternalSampleFiles } from '~/utils/internal-sample-files'
import Example from '../sources/file-input-total.vue'

const example = useTemplateRef('example')

function choose(each: number) {
  const files = ['원고.txt', '수정 사항.txt'].map((name) => new File(['a'.repeat(each)], name, { type: 'text/plain' }))
  selectInternalSampleFiles(example.value, files)
}
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="choose(768)">합계 1.5 KB 선택</UIButton>
      <UIButton size="sm" variant="outline" @click="choose(1536)">합계 3 KB 선택</UIButton>
    </template>
    <Example ref="example" />
  </InternalExample>
</template>
