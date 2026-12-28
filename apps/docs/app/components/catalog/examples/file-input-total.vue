<script setup lang="ts">
import type { FileInput } from '@sectile/opus'
import { shallowRef } from 'vue'
import Example from '../sources/file-input-total.vue'

const attachments = shallowRef<InstanceType<typeof FileInput> | null>(null)

function choose(each: number) {
  const files = ['원고.txt', '수정 사항.txt'].map((name) => new File(['a'.repeat(each)], name, { type: 'text/plain' }))
  attachments.value?.selectFiles(files)
}
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="choose(768)">합계 1.5 KB 선택</UIButton>
      <UIButton size="sm" variant="outline" @click="choose(1536)">합계 3 KB 선택</UIButton>
    </template>
    <Example v-model:attachments="attachments" />
  </InternalExample>
</template>
