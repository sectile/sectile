<script setup lang="ts">
const stages = [
  { id: 'view', stage: '상품 조회', sessions: 1200 },
  { id: 'cart', stage: '상품 담기', sessions: 640 },
  { id: 'checkout', stage: '결제 시작', sessions: 380 },
  { id: 'order', stage: '주문 완료', sessions: 250 },
]
const number = new Intl.NumberFormat('ko-KR')
const percent = new Intl.NumberFormat('ko-KR', { style: 'percent', maximumFractionDigits: 1 })
const rates = new Map(stages.slice(1).map((stage, index) => [
  stage.stage, percent.format(stage.sessions / stages[index]!.sessions),
]))
</script>

<template>
  <UIBarChart tooltip label="상품 조회에서 주문 완료까지의 전환 퍼널" :data="stages" category="stage"
    :series="[{ field: 'sessions', label: '도달 세션 수' }]" orientation="horizontal" :legend="false"
    :category-axis="{ ticks: stages.length }" :value-axis="{ label: '도달 세션 수', ticks: 5 }">
    <template #tooltip="{ title, value }">
      <strong>{{ title }}</strong>
      <span v-if="typeof value === 'number'">{{ number.format(value) }}세션</span>
      <span v-if="rates.has(title)">이전 단계 대비 {{ rates.get(title) }}</span>
    </template>
  </UIBarChart>
</template>
