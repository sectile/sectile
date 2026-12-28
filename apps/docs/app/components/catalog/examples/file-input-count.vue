<script setup lang="ts">
import type { FileInput } from '@sectile/opus'
import { shallowRef } from 'vue'
import Example from '../sources/file-input-count.vue'

const attachments = shallowRef<InstanceType<typeof FileInput> | null>(null)

const names = ['견적서.txt', '계약서 초안.txt', '현장 사진 목록.txt']

function choose(count: number) {
  const files = names.slice(0, count).map(name => new File(['인테리어 공사 자료'], name, { type: 'text/plain' }))
  attachments.value?.selectFiles(files)
}
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="choose(2)">파일 2개 선택</UIButton>
      <UIButton size="sm" variant="outline" @click="choose(3)">파일 3개 선택</UIButton>
    </template>
    <Example v-model:attachments="attachments" />
  </InternalExample>
</template>
