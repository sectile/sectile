<script setup lang="ts">
import { type CheckboxValue } from '@sectile/opus'
import { computed } from 'vue'

const checked = defineModel<CheckboxValue>('checked', { default: false })

const { disabled = false, readonly = false } = defineProps<{ disabled?: boolean; readonly?: boolean }>()

const attributes = computed(() => ({
  label: '배포 알림',
  description: '새 버전이 배포되면 알림을 받습니다.',
  disabled: disabled || undefined,
  readonly: readonly || undefined,
}))
</script>

<template>
  <UICheckbox v-model="checked" v-bind="attributes" />
</template>
