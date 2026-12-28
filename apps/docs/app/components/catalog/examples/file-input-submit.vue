<script setup lang="ts">
import { defineComponentHandlers, type FileInput } from '@sectile/opus'
import { ref, shallowRef } from 'vue'
import Example from '../sources/file-input-submit.vue'

const input = shallowRef<InstanceType<typeof FileInput> | null>(null)

const submitted = ref('')

const selectSampleHandlers = defineComponentHandlers('Button', {
  click() {
    input.value?.selectFiles([new File(['2분기 사업 계획 검토 의견'], '사업 계획 검토서.txt', { type: 'text/plain' })])
  },
})
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" v-bind="selectSampleHandlers">샘플 파일 선택</UIButton>
    </template>
    <Example v-model:submitted="submitted" v-model:input="input" />
    <template #footer><output>{{ submitted || '아직 제출하지 않음' }}</output></template>
  </InternalExample>
</template>
