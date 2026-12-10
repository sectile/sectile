<script setup lang="ts">
import { createFileUploadAdapter } from "@sectile/opus";
import FileUploadDemo from "./sources/file-upload.vue";

const upload = createFileUploadAdapter(({ file, signal }) => file.stream().pipeTo(new WritableStream(), { signal }));
</script>

<template>
  <FileUploadDemo :adapter="upload" />
</template>
