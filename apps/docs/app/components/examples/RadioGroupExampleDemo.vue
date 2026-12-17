<script lang="ts">
export const options = [
  { value: 'compact', label: '간결하게' },
  { value: 'comfortable', label: '여유 있게' },
] as const
</script>

<script setup lang="ts">
import { computed } from 'vue'

const density = defineModel<string>({ default: 'compact' })

const { horizontal = false, readonly = false, disabled = false } = defineProps<{
  horizontal?: boolean
  readonly?: boolean
  disabled?: boolean
}>()

const attributes = computed(() => ({
  label: '화면 밀도',
  orientation: horizontal ? 'horizontal' as const : undefined,
  readonly: readonly || undefined,
  disabled: disabled || undefined,
}))
</script>

<template>
  <UIRadioGroup v-model="density" :options="options" v-bind="attributes" />
</template>
