<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { selectInternalSampleFiles } from '~/utils/internal-sample-files'
import Example from '../sources/file-input-clear.vue'

const example = useTemplateRef('example')

const sample = new File(['신규 문서 검토'], '검토 메모.txt', { type: 'text/plain' })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="selectInternalSampleFiles(example, [sample])">검토 메모 선택</UIButton>
    </template>
    <Example ref="example" />
  </InternalExample>
</template>
