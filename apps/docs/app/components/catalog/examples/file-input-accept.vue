<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { selectInternalSampleFiles } from '~/utils/internal-sample-files'
import Example from '../sources/file-input-accept.vue'

const example = useTemplateRef('example')

const csv = new File(['번호,현황\n1,완료'], '진행 현황.csv', { type: 'text/csv' })

const text = new File(['진행 현황'], '진행 현황.txt', { type: 'text/plain' })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="selectInternalSampleFiles(example, [csv])">CSV 선택</UIButton>
      <UIButton size="sm" variant="outline" @click="selectInternalSampleFiles(example, [text])">TXT 선택</UIButton>
    </template>
    <Example ref="example" />
  </InternalExample>
</template>
