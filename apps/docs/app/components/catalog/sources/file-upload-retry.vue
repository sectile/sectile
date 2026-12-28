<script setup lang="ts">
import type { FileUploadAdapter } from '@sectile/opus'

const { file, adapter } = defineProps<{
  file?: File
  adapter: FileUploadAdapter<File>
}>()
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
