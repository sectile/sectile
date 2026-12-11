<script setup lang="ts">
import type { FileUploadAdapter } from '@sectile/opus'
import FileUploadRetryDemo from '../sources/file-upload-retry.vue'

const file = new File(['로컬 예제 파일'], '검토 메모.txt', { type: 'text/plain' })
let attempts = 0
const adapter: FileUploadAdapter<File, string> = ({ file, signal }) => ({
  result: (async () => {
    const firstAttempt = ++attempts === 1
    await new Promise<void>(resolve => setTimeout(resolve, 1400))
    signal.throwIfAborted()
    if (firstAttempt) throw new Error('예제 전송 실패')
    return file.name
  })(),
})
</script>

<template>
  <FileUploadRetryDemo :file :adapter />
</template>
