<script setup lang="ts">
import type { FileUploadAdapter } from '@sectile/opus'

const { items, adapter } = defineProps<{
  items: readonly { id: string; file: File }[]
  adapter: FileUploadAdapter<File>
}>()
</script>

<template>
  <UIFileUploadQueue :items :adapter :concurrency="1" />
</template>
