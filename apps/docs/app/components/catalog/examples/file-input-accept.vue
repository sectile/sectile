<script setup lang="ts">
import type { FileInput } from '@sectile/opus'
import { shallowRef } from 'vue'
import Example from '../sources/file-input-accept.vue'

const attachment = shallowRef<InstanceType<typeof FileInput> | null>(null)

const csv = new File(['번호,현황\n1,완료'], '진행 현황.csv', { type: 'text/csv' })

const text = new File(['진행 현황'], '진행 현황.txt', { type: 'text/plain' })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="attachment?.selectFiles([csv])">CSV 선택</UIButton>
      <UIButton size="sm" variant="outline" @click="attachment?.selectFiles([text])">TXT 선택</UIButton>
    </template>
    <Example v-model:attachment="attachment" />
  </InternalExample>
</template>
