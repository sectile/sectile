<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const services = ['결제', '주문', '프로필', '검색', '메시지', '알림', '쿠폰', '리뷰', '배송 조회', '장바구니']
const service = (index: number) => services[index % services.length]!
// Service i joins the comparison at step i - 4 and is retired in launch order shuffled in groups of four,
// so each step one service leaves both series together while one new service joins.
const retiredAt = (index: number) => index + 1 + [2, -1, 1, -2][index % 4]!

const running = computed(() => Array.from({ length: 7 }, (_, offset) => step - 2 + offset)
  .filter(index => index >= 0 && retiredAt(index) > step))
const chart = computed(() => createChartData('combo', {
  data: running.value.map(index => ({
    id: index,
    x: service(index),
    throughput: Math.round(150 + 55 * Math.sin(index * 1.7) + 15 * Math.sin(index * 0.6)),
    errors: Math.round((1.4 + 0.9 * Math.sin(index * 2.6) + 0.3 * Math.sin(index * 1.1)) * 10) / 10,
  })),
  series: [
    { field: 'throughput', kind: 'bar', label: '처리량' },
    { field: 'errors', kind: 'line', axis: 'secondary', label: '오류율' },
  ],
}))

watchEffect(() => {
  const retired = Array.from({ length: 5 }, (_, offset) => step - 3 + offset).find(index => index >= 0 && retiredAt(index) === step)
  label.value = retired === undefined ? `서비스 ${running.value.length}개 비교`
    : `${service(retired)} 중단, ${service(step + 4)} 비교 시작`
})
</script>

<template>
  <UIComboChart v-bind="chart" label="운영 서비스별 처리량과 오류율"
    :y="{ unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 240 } }"
    :secondary-y="{ unit: '%', domain: { kind: 'numeric', minimum: 0, maximum: 3 } }" :animate="{ update: true }" />
</template>
