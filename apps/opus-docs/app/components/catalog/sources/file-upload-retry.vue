<script setup lang="ts">
import { createFileUploadAdapter, type FileUploadAdapter } from "@connextable/ui";

const { file, uploadUrl = "/api/uploads", adapter } = defineProps<{
  file?: File;
  uploadUrl?: string;
  adapter?: FileUploadAdapter<File>;
}>();
const upload = adapter ?? createFileUploadAdapter({ url: uploadUrl });
</script>

<template>
  <UIFileUpload :file :adapter="upload">
    <template #upload="{ status }">{{ status === 'failed' ? '다시 시도' : '전송 시작' }}</template>
    <template #cancel>취소</template>
    <template #status="{ status }">
      <span v-if="status === 'failed'" role="alert">실패</span>
      <span v-else-if="status === 'canceled'" role="status">취소됨</span>
      <span v-else-if="status === 'succeeded'" role="status">완료</span>
    </template>
  </UIFileUpload>
</template>
