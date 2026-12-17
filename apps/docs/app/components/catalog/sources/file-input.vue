<script lang="ts">
export const variants = ['compact', 'card'] as const
export const sampleFile = new File(['예제 검토 내용'], '검토 메모.txt', { type: 'text/plain' })
</script>

<script setup lang="ts">
import { computed } from 'vue'

const files = defineModel<readonly File[]>('files', { default: () => [sampleFile] })

const { variant = 'compact', clearable = true } = defineProps<{ variant?: string | null; clearable?: boolean }>()

const attributes = computed(() => ({
  label: '첨부 파일',
  variant: variants.find(value => value === variant),
  clearable: clearable ? undefined : false,
}))
</script>

<template>
  <UIFileInput v-model="files" v-bind="attributes" />
</template>
