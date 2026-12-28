<script setup lang="ts">
import type { FileInput } from '@sectile/opus'

const attachments = defineModel<InstanceType<typeof FileInput> | null>('attachments', { default: null })

const attributes = { label: '첨부 파일', multiple: true, maxFiles: 2, hint: '최대 2개' }
</script>

<template>
  <UIFileInput ref="attachments" v-bind="attributes" />
</template>
