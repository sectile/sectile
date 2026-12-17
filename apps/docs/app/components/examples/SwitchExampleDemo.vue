<script lang="ts">
export const sizes = ['sm', 'md', 'lg'] as const
</script>

<script setup lang="ts">
import { computed } from 'vue'

const receiveCommentNotifications = defineModel<boolean>('receiveCommentNotifications', { default: true })

const { size = 'md', readonly = false, disabled = false } = defineProps<{
  size?: string | null
  readonly?: boolean
  disabled?: boolean
}>()

const attributes = computed(() => ({
  label: '댓글 알림',
  size: sizes.find(value => value === size),
  readonly: readonly || undefined,
  disabled: disabled || undefined,
}))
</script>

<template>
  <UISwitch v-model="receiveCommentNotifications" v-bind="attributes" />
</template>
