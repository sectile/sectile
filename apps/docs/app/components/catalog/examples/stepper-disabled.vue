<script setup lang="ts">

import { ref } from 'vue'

const items = [
  { value: 'account', label: '계정' },
  { value: 'delivery', label: '배송' },
  { value: 'payment', label: '결제' },
  { value: 'review', label: '확인' },
]
const current = ref('delivery')
const stepLabel = (value: string) => items.find(item => item.value === value)?.label ?? value

</script>

<template>
  <UIStepper v-model="current" :items="items" :disabled-items="['review']" label="주문 단계">
    <template #panel="{ item }">
      <strong>{{ item.label }}</strong>
      <WireframePlaceholder block size="lg" />
    </template>
    <template #next-label="{ targetValue }">
      {{ targetValue === null ? '마지막 단계' : stepLabel(targetValue) + ' 단계로' }}
    </template>
  </UIStepper>
</template>
