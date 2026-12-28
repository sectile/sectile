<script setup lang="ts">
import type { FileInput } from '@sectile/opus'

const attachment = defineModel<InstanceType<typeof FileInput> | null>('attachment', { default: null })

const attributes = { label: '검토할 문서' }
</script>

<template>
  <UIFileInput ref="attachment" v-bind="attributes" />
</template>
