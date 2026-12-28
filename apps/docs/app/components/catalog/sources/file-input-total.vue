<script setup lang="ts">
import type { FileInput } from '@sectile/opus'

const attachments = defineModel<InstanceType<typeof FileInput> | null>('attachments', { default: null })

const attributes = { label: '첨부 파일', multiple: true, maxTotalSize: 2048, hint: '선택한 파일을 합해 최대 2 KB' }
</script>

<template>
  <UIFileInput ref="attachments" v-bind="attributes" />
</template>
