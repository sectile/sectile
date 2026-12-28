<script setup lang="ts">
import { ref } from 'vue'
import type { CopyToClipboardStatusChange } from '@sectile/opus'
import Example from './sources/copy-to-clipboard.vue'

const status = ref<CopyToClipboardStatusChange['current']>('idle')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:status="status" />
    <template #footer>
      <output>{{ status === "copied" ? "주문번호를 복사했습니다." : status === "failed" ? "복사하지 못했습니다. 번호를 직접 복사해 주세요." : "" }}</output>
    </template>
  </InternalExample>
</template>
