<script setup lang="ts">
import type { FileInput } from '@sectile/opus'

const attachment = defineModel<InstanceType<typeof FileInput> | null>('attachment', { default: null })

const attributes = { label: '첨부 문서', variant: 'card', maxFileSize: 1024, hint: '파일당 최대 1 KB' } as const
</script>

<template>
  <UIFileInput ref="attachment" v-bind="attributes" />
</template>
