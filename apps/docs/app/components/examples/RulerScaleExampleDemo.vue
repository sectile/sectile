<script lang="ts">
export const unit = 'mm'
</script>

<script setup lang="ts">
const { start = 0, end = 100, reverse, step, orientation = 'horizontal' } = defineProps<{
  start?: number
  end?: number
  reverse?: boolean
  step?: number
  orientation?: 'horizontal' | 'vertical'
}>()

</script>

<template>
  <UIRuler :start="start || undefined" :end :reverse="reverse || undefined" :step :orientation="orientation === 'vertical' ? orientation : undefined"
    :unit :label="`${start}에서 ${end}까지의 눈금`" />
</template>
