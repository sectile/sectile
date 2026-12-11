<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// 온라인과 직영점은 상시 운영하고, 단기 채널은 세 개씩 계약해서 한 단계마다 하나씩 종료합니다.
const shortTerm = ['팝업', '도매', '박람회', '홈쇼핑', '라이브 커머스', '제휴몰', '편의점 입점', '면세점', '기업 납품']
function sales(index: number) {
  return Math.round(50 + 20 * Math.sin(index * 1.9) + 10 * Math.sin(index * 0.7))
}

const chart = computed(() => {
  // 단기 채널은 계약한 순서대로 한 단계에 하나씩 종료합니다.
  const last = Math.floor(step / 3) * 3 + 2
  return createChartData('pie', {
    data: [
      { id: 'online', label: '온라인', value: 84 },
      { id: 'shop', label: '직영점', value: 59 },
      ...Array.from({ length: last - step + 1 }, (_, offset) => {
        const index = step + offset
        return { id: `channel-${index}`, label: shortTerm[index % shortTerm.length]!, value: sales(index) }
      }),
    ],
  })
})

watchEffect(() => {
  const ended = shortTerm[(step - 1) % shortTerm.length]
  label.value = step === 0 ? `판매 채널 ${chart.value.data.length}개 운영`
    : step % 3 === 0 ? `${ended} 종료, 새 단기 채널 3개 계약`
      : `${ended} 종료, 남은 채널 ${chart.value.data.length}개`
})
</script>

<template>
  <UIPieChart v-bind="chart" label="운영 중인 채널의 판매 비중" :animate="{ update: true }" />
</template>
