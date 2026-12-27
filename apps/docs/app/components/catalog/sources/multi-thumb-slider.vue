<script lang="ts">
export const orientations = ['horizontal', 'vertical'] as const
</script>

<script setup lang="ts">
import { computed } from 'vue'

const thumbs = ['시작값', '끝값']

const values = defineModel<readonly string[]>('values', { default: () => ['120', '340'] })

const { orientation = 'horizontal', rightToLeft = false } = defineProps<{ orientation?: string | null; rightToLeft?: boolean }>()

const attributes = computed(() => ({
  min: '50',
  max: '500',
  step: '10',
  label: '선택 범위',
  orientation: orientations.find(value => value === orientation),
  direction: rightToLeft ? 'rtl' as const : undefined,
}))
</script>

<template>
  <UIMultiThumbSlider v-model="values" :thumbs="thumbs" :get-thumb-label="thumb => thumb" v-bind="attributes" />
</template>
