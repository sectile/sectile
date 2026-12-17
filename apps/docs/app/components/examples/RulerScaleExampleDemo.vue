<script lang="ts">
export const unit = 'mm'
</script>

<script setup lang="ts">
const { start = 0, end = 100, step, orientation = 'horizontal' } = defineProps<{
  start?: number
  end?: number
  step?: number
  orientation?: 'horizontal' | 'vertical'
}>()

</script>

<template>
  <UIRuler :start="start || undefined" :end :step :orientation="orientation === 'vertical' ? orientation : undefined"
    :unit :label="`${start}에서 ${end}까지의 눈금`" />
</template>
