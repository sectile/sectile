<script setup lang="ts">
import type { FileUploadAdapter } from '@sectile/opus'

// `send` is the app's upload request; it stops when its signal aborts.
const { send } = defineProps<{ send: (file: File, options: { signal: AbortSignal }) => Promise<string> }>()

const file = new File(['3분기 운영 회의 안건과 결정 사항'], '회의록.txt', { type: 'text/plain' })

// Each attempt owns its request; `dispose` runs when the attempt ends, including a cancel, and aborts it.
const adapter: FileUploadAdapter<File, string> = ({ file }) => {
  const request = new AbortController()
  return { result: send(file, { signal: request.signal }), dispose: () => request.abort() }
}
</script>

<template>
  <UIFileUpload :file="file" :adapter="adapter">
    <template #upload>전송 시작</template>
    <template #cancel>취소</template>
    <template #status="{ status }">
      <span v-if="status === 'canceled'" role="status">취소됨</span>
      <span v-else-if="status === 'succeeded'" role="status">완료</span>
    </template>
  </UIFileUpload>
</template>
