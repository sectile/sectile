<script setup lang="ts">
import { computed } from 'vue'

const length = defineModel<string | null>('length', { default: '12.5' })

const { unit = 'cm', clearable = true, readonly = false } = defineProps<{
  unit?: string | null
  clearable?: boolean
  readonly?: boolean
}>()

const attributes = computed(() => ({
  label: '부품 길이',
  placeholder: '예: 12.5',
  unit: unit ?? 'cm',
  clearable: clearable || undefined,
  readonly: readonly || undefined,
}))
</script>

<template>
  <UINumberField v-model="length" v-bind="attributes" />
</template>
