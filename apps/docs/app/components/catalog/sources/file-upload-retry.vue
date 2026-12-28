<script setup lang="ts">
import { defineFileUploadAdapter } from '@sectile/opus'

// `send` is the app's upload request; it stops when its signal aborts.
const { file, send } = defineProps<{
  file?: File
  send: (file: File, options: { signal: AbortSignal }) => Promise<unknown>
}>()

const adapter = defineFileUploadAdapter(({ file, signal }) => ({ result: send(file, { signal }) }))
</script>

<template>
  <UIFileUpload :file :adapter>
    <template #upload="{ status }">{{ status === 'failed' ? '다시 시도' : '전송 시작' }}</template>
    <template #cancel>취소</template>
    <template #status="{ status }">
      <span v-if="status === 'failed'" role="alert">실패</span>
      <span v-else-if="status === 'canceled'" role="status">취소됨</span>
      <span v-else-if="status === 'succeeded'" role="status">완료</span>
    </template>
  </UIFileUpload>
</template>
