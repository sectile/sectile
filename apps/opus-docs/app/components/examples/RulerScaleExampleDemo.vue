<script lang="ts">
export const unit = "mm";
</script>

<script setup lang="ts">
const { start = 0, end = 100, step, orientation = "horizontal", narrow = false } = defineProps<{
  start?: number;
  end?: number;
  step?: number;
  orientation?: "horizontal" | "vertical";
  narrow?: boolean;
}>();

</script>

<template>
  <div :style="{ maxInlineSize: narrow && orientation === 'horizontal' ? '12rem' : undefined }">
    <UIRuler :start="start || undefined" :end :step :orientation="orientation === 'vertical' ? orientation : undefined"
      :unit :label="`${start}에서 ${end}까지의 눈금`" />
  </div>
</template>
