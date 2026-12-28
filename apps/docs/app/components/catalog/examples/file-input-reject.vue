<script setup lang="ts">
import type { FileInput } from '@sectile/opus'
import { shallowRef } from 'vue'
import Example from '../sources/file-input-reject.vue'

const attachment = shallowRef<InstanceType<typeof FileInput> | null>(null)

function sample(name: string, bytes: number) {
  attachment.value?.selectFiles([new File(['a'.repeat(bytes)], name, { type: 'text/plain' })])
}
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="sample('회의록 요약.txt', 600)">600 B 선택</UIButton>
      <UIButton size="sm" variant="outline" @click="sample('회의록 전문.txt', 2048)">2 KB 선택</UIButton>
    </template>
    <Example v-model:attachment="attachment" />
  </InternalExample>
</template>
