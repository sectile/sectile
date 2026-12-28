<script setup lang="ts">
import { defineFileUploadAdapter } from '@sectile/opus'

// `send` is the app's upload request; it stops when its signal aborts.
const { send } = defineProps<{ send: (file: File, options: { signal: AbortSignal }) => Promise<unknown> }>()

// The adapter owns the transport: an HTTP request, a storage SDK, or a local handler.
const adapter = defineFileUploadAdapter(({ file, signal }) => ({ result: send(file, { signal }) }))
</script>

<template>
  <UIFileUpload :adapter auto-start />
</template>
