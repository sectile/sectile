<script setup lang="ts">
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import FileUploadRetryDemo from '../sources/file-upload-retry.vue'

const file = new File(['다음 배포 전에 확인할 검토 의견'], '검토 메모.txt', { type: 'text/plain' })

// The mock upload fails its first request only, so the row starts on its retry.
const harness = createInternalPreviewHarness((upload: File) => upload.name, { settings: { delayMs: 1400 } })
harness.failNext()
</script>

<template>
  <FileUploadRetryDemo :file :send="harness.read" />
</template>
