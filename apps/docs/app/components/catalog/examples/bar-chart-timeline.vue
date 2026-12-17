<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

// Orders are counted hourly from 11:00 to 22:00 Korea Standard Time, then again from 11:00 the next day.
const start = Date.UTC(2026, 7, 12, 2)
const hours = 12
const clock = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Seoul' })

// Orders peak at lunch and dinner, and delivery grows late at night. How busy a branch is varies by day.
const chart = computed(() => {
  const day = Math.floor(step / hours)
  const hour = 11 + step % hours
  const rush = Math.exp(-((hour - 12.5) ** 2) / 2) + 0.8 * Math.exp(-((hour - 18.5) ** 2) / 3)
  const late = hour >= 20 ? 1 : 0
  return createChartData('bar', {
    data: ['본점', '역삼점'].map((branch, index) => {
      const busy = 0.85 + 0.15 * Math.sin(day * 1.3 + index * 2.1)
      return {
        id: branch,
        branch,
        store: Math.round((10 + 40 * rush) * busy + 4 * Math.sin(step * 1.7 + index * 2)),
        delivery: Math.round((8 + 28 * rush + 12 * late) * busy + 4 * Math.sin(step * 1.1 + index)),
      }
    }),
    category: 'branch',
    series: [{ field: 'store', label: '매장 주문' }, { field: 'delivery', label: '배달 주문' }],
  })
})

watchEffect(() => {
  const time = start + Math.floor(step / hours) * 86_400_000 + step % hours * 3_600_000
  const store = chart.value.data.reduce((sum, row) => sum + row.store, 0)
  const delivery = chart.value.data.reduce((sum, row) => sum + row.delivery, 0)
  label.value = `${clock.format(time)} 주문, 배달 비중 ${Math.round(delivery / (store + delivery) * 100)}%`
})
</script>

<template>
  <UIBarChart v-bind="chart" label="지점별 매장 및 배달 주문" placement="stacked"
    :value-axis="{ label: '주문', unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 100 } }" :animate="{ update: true }" />
</template>
