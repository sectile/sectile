<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import { ref, useTemplateRef } from 'vue'
import { selectInternalSampleFiles } from '~/utils/internal-sample-files'
import Example from '../sources/file-input-submit.vue'

const example = useTemplateRef('example')

const submitted = ref('')

const selectSampleHandlers = defineComponentHandlers('Button', {
  click() {
    const sample = new File(['2분기 사업 계획 검토 의견'], '사업 계획 검토서.txt', { type: 'text/plain' })
    selectInternalSampleFiles(example.value, [sample])
  },
})
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" v-bind="selectSampleHandlers">샘플 파일 선택</UIButton>
    </template>
    <Example ref="example" v-model:submitted="submitted" />
    <template #footer><output>{{ submitted || '아직 제출하지 않음' }}</output></template>
  </InternalExample>
</template>
