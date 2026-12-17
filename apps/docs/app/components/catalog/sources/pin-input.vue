<script setup lang="ts">
import { computed, watch } from 'vue'

const { length = 6, mask = false, readonly = false, disabled = false } = defineProps<{
  length?: number
  mask?: boolean
  readonly?: boolean
  disabled?: boolean
}>()
const code = defineModel<string>('code', { default: '123' })

const completed = defineModel<boolean>('completed', { default: false })

watch(() => length, count => { code.value = code.value.slice(0, count) })

watch(code, value => { if (Array.from(value).length < length) completed.value = false })

const attributes = computed(() => ({
  label: '인증 코드',
  length,
  mask: mask || undefined,
  readonly: readonly || undefined,
  disabled: disabled || undefined,
}))
</script>

<template>
  <UIPinInput v-bind="attributes" v-model="code" @complete="completed = true" />
</template>
