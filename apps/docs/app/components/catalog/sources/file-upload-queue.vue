<script setup lang="ts">
import { defineFileUploadAdapter } from '@sectile/opus'

// `send` is the app's upload request; it stops when its signal aborts.
const { items, send } = defineProps<{
  items: readonly { id: string; file: File }[]
  send: (file: File, options: { signal: AbortSignal }) => Promise<unknown>
}>()

const adapter = defineFileUploadAdapter(({ file, signal }) => ({ result: send(file, { signal }) }))
</script>

<template>
  <UIFileUploadQueue :items :adapter :concurrency="1" />
</template>
