<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const months = ['4월', '5월', '6월', '7월', '8월']
// Each forecast update shifts a little with demand and contracts; the same update always gives the same values.
function forecast(month: number) {
  return Math.round(52 + month * 6 + 14 * Math.sin(step * 0.7 + month * 1.3) + 6 * Math.sin(step * 1.9 + month))
}

const chart = computed(() => createChartData('line', {
  data: months.map((month, index) => ({ id: index, month, actual: forecast(index), target: 48 + index * 8 })),
  x: { field: 'month', scale: 'categorical' },
  series: [{ field: 'actual', label: '전망' }, { field: 'target', label: '목표' }],
}))

watchEffect(() => {
  const ahead = chart.value.data.filter(({ actual, target }) => actual >= target).length
  label.value = `${step + 1}차 전망, 목표 이상인 달 ${ahead}개`
})
</script>

<template>
  <UILineChart v-bind="chart" label="월별 목표와 매출 전망" :y="{ label: '매출', unit: '백만 원', domain: { kind: 'numeric', minimum: 0, maximum: 100 } }"
    :animate="{ update: true }" />
</template>
