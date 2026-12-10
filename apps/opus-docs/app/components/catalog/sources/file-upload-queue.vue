<script setup lang="ts">
import { createFileUploadAdapter, type FileUploadAdapter } from "@connextable/ui";

const { items, uploadUrl = "/api/uploads", adapter } = defineProps<{
  items: readonly { id: string; file: File }[];
  uploadUrl?: string;
  adapter?: FileUploadAdapter<File>;
}>();
const upload = adapter ?? createFileUploadAdapter({ url: uploadUrl });
</script>

<template>
  <UIFileUploadQueue :items :adapter="upload" :concurrency="1" />
</template>
