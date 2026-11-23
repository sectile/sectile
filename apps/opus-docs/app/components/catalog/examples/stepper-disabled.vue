<script setup lang="ts">
import { UIStepper } from "@connextable/ui";

import { ref } from 'vue'

const steps = [
  { id: 'account', label: '계정', detail: '주문 연락처를 확인합니다.' },
  { id: 'delivery', label: '배송', detail: '배송 주소와 수령 방법을 확인합니다.' },
  { id: 'payment', label: '결제', detail: '결제 방법을 선택합니다.' },
  { id: 'review', label: '확인', detail: '주문 내용을 확인합니다.' },
]
const items = steps.map(({ id, label, detail }) => ({ value: id, label, description: detail }));
const current = ref('delivery')
const stepLabel = (id: string) => steps.find(step => step.id === id)?.label ?? id

</script>

<template>
  <UIStepper v-model="current" :items="items" :disabled-items="['review']" label="주문 단계">
    <template #panel="{ item }">
      <strong>{{ item.label }}</strong>
      <p>{{ item.description }}</p>
    </template>
    <template #next-label="{ targetValue }">
      {{ targetValue === null ? '마지막 단계' : stepLabel(targetValue) + ' 단계로' }}
    </template>
  </UIStepper>
</template>
