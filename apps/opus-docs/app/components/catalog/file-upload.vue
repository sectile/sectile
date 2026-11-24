<script setup lang="ts">
import { createFileUploadAdapter } from "@connextable/ui";

const upload = createFileUploadAdapter(({ file, signal }) => file.stream().pipeTo(new WritableStream(), { signal }));
</script>

<template>
  <UIFileUpload :adapter="upload" auto-start />
</template>
