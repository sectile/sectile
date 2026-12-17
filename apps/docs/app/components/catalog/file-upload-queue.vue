<script setup lang="ts">
import type { FileUploadAdapter } from '@sectile/opus'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import FileUploadQueueDemo from './sources/file-upload-queue.vue'

const filenames = ['요구사항.txt', '신규 주문 관리 화면 접근성 검토 및 배포 승인 체크리스트.txt', '작업 안내.txt']
const items = filenames.map(name => ({
  id: name,
  file: new File(['로컬 예제'], name, { type: 'text/plain' }),
}))

// The mock upload fails the first transfer once, so the queue shows a failed row to retry.
const harness = createInternalPreviewHarness((file: File) => file.name, { settings: { delayMs: 1200 } })
harness.failNext()

const adapter: FileUploadAdapter<File, string> = ({ file, signal }) => ({ result: harness.read(file, { signal }) })
</script>

<template>
  <FileUploadQueueDemo :items :adapter />
</template>
