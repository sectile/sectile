<script setup lang="ts">
import type { FileUploadAdapter } from '@sectile/opus'

// The adapter owns the transport: an HTTP request, a storage SDK, or a local handler.
const { adapter } = defineProps<{ adapter: FileUploadAdapter<File> }>()
</script>

<template>
  <UIFileUpload :adapter auto-start />
</template>
