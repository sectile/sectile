<script lang="ts">
export const layouts = ['stepper', 'field'] as const
</script>

<script setup lang="ts">
import { computed, watch } from 'vue'

const count = defineModel<string>('count', { default: '5' })

const { layout = 'stepper', step = '1' } = defineProps<{ layout?: string | null; step?: string | null }>()

watch(() => step, value => {
  if (value === '5') count.value = String(Math.round(Number(count.value) / 5) * 5)
})

const attributes = computed(() => ({
  label: '주문 수량',
  min: '0',
  max: '100',
  step: step ?? '1',
  unit: '개',
  layout: layouts.find(value => value === layout),
}))
</script>

<template>
  <UISpinButton v-model="count" v-bind="attributes" />
</template>
