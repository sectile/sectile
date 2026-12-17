<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// Search and direct visits are always there; each step one newly detected referral source arrives.
const sources = ['추천', '캠페인', '뉴스레터', '소셜 광고', '제휴 블로그', '앱 푸시', '가격 비교', '동영상 광고', '커뮤니티', '오프라인 QR']
const recent = 4
function visits(index: number) {
  return Math.round(60 + 30 * Math.sin(index * 1.7) + 15 * Math.sin(index * 0.6))
}

const chart = computed(() => {
  // Show up to four recent sources; when more arrive, the first detected one leaves.
  const first = Math.max(0, step - recent)
  return createChartData('pie', {
    data: [
      { id: 'search', label: '검색', value: 145 },
      { id: 'direct', label: '직접 방문', value: 68 },
      ...Array.from({ length: step - first }, (_, offset) => {
        const index = first + offset
        return { id: `source-${index}`, label: sources[index % sources.length]!, value: visits(index) }
      }),
    ],
  })
})

watchEffect(() => {
  label.value = step === 0 ? '검색과 직접 방문 집계'
    : `${sources[(step - 1) % sources.length]} 유입 추가, 경로 ${chart.value.data.length}개 표시`
})
</script>

<template>
  <UIPieChart v-bind="chart" label="유입 경로별 방문" :inner-radius="0.58"
    :center="{ label: '전체 방문' }" :animate="{ update: true }" />
</template>
