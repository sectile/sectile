<script lang="ts">
export const orientations = ['horizontal', 'vertical'] as const
</script>

<script setup lang="ts">
import { computed } from 'vue'

const value = defineModel<string>('value', { default: '40' })

const { orientation = 'horizontal', readonly = false, rightToLeft = false } = defineProps<{
  orientation?: string | null
  readonly?: boolean
  rightToLeft?: boolean
}>()

const attributes = computed(() => ({
  min: '0',
  max: '100',
  step: '1',
  label: '밝기',
  orientation: orientations.find(value => value === orientation),
  direction: rightToLeft ? 'rtl' as const : undefined,
  readonly: readonly || undefined,
}))
</script>

<template>
  <UISlider v-model="value" v-bind="attributes" />
</template>
