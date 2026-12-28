<script setup lang="ts">
import FileUploadDemo from './sources/file-upload.vue'

const send = (file: File, options: { signal: AbortSignal }) => file.stream().pipeTo(new WritableStream(), options)
</script>

<template>
  <FileUploadDemo :send />
</template>
