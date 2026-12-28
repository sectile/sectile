<script setup lang="ts">
import type { FileInput } from '@sectile/opus'
import { shallowRef } from 'vue'
import Example from '../sources/file-input-clear.vue'

const attachment = shallowRef<InstanceType<typeof FileInput> | null>(null)

const sample = new File(['신규 문서 검토'], '검토 메모.txt', { type: 'text/plain' })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="attachment?.selectFiles([sample])">검토 메모 선택</UIButton>
    </template>
    <Example v-model:attachment="attachment" />
  </InternalExample>
</template>
