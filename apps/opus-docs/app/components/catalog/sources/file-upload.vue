<script setup lang="ts">
import { createFileUploadAdapter, type FileUploadAdapter } from "@sectile/opus";

const { uploadUrl = "/api/uploads", adapter } = defineProps<{
  uploadUrl?: string;
  adapter?: FileUploadAdapter<File>;
}>();
const upload = adapter ?? createFileUploadAdapter({ url: uploadUrl });
</script>

<template>
  <UIFileUpload :adapter="upload" auto-start />
</template>
