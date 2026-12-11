<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const visible = 6
// 지점은 이 순서대로 문을 엽니다. 목록을 한 바퀴 돌면 같은 지역에 2호점, 3호점이 생깁니다.
const areas = ['종로', '성수', '마포', '강남', '잠실', '홍대', '여의도', '판교', '분당', '일산', '수원', '송도']
function branch(index: number) {
  const round = Math.floor(index / areas.length)
  return `${areas[index % areas.length]}${round === 0 ? '점' : `${round + 1}호점`}`
}
const orders = (index: number) => Math.round(92 + 28 * Math.sin(index * 1.9) + 14 * Math.sin(index * 0.7))

const last = computed(() => 1 + step)
const first = computed(() => Math.max(0, last.value - visible + 1))
// 최근 개점한 여섯 지점을 보여 줍니다. 새 지점이 오른쪽에 붙으면 가장 먼저 연 지점이 빠집니다.
const chart = computed(() => createChartData('bar', {
  data: Array.from({ length: last.value - first.value + 1 }, (_, offset) => {
    const index = first.value + offset
    return { id: index, branch: branch(index), orders: orders(index) }
  }),
  category: 'branch',
  series: [{ field: 'orders', label: '주문' }],
}))

watchEffect(() => {
  label.value = `${branch(last.value)} 개점, 최근 ${last.value - first.value + 1}개 지점 표시`
})
</script>

<template>
  <UIBarChart v-bind="chart" label="영업 지점별 주문"
    :value-axis="{ unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 150 } }" :animate="{ update: true }" />
</template>
