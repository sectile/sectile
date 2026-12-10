<script setup lang="ts">
import type { FileUploadAdapter } from '@sectile/opus'
import FileUploadDemo from './sources/file-upload.vue'

const upload: FileUploadAdapter<File> = ({ file, signal }) => ({
  result: file.stream().pipeTo(new WritableStream(), { signal }),
})
</script>

<template>
  <FileUploadDemo :adapter="upload" />
</template>
