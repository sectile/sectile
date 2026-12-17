<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const opening = 40
const sponsorship = 55
const expenses = ['대관료', '외주비', '행사비', '인쇄비', '다과비', '장비 대여', '교통비', '홍보비']
const expense = (index: number) => expenses[index % expenses.length]!
const amount = (index: number) => -Math.round(15 + 6 * Math.sin(index * 1.9) + 2 * Math.sin(index * 0.7))
// Expense i is scheduled at step i - 3 and canceled in schedule order shuffled in groups of four,
// so each step one expense is canceled and leaves while one new expense is scheduled.
const cancelledAt = (index: number) => index + 1 + [2, -1, 1, -2][index % 4]!

const planned = computed(() => Array.from({ length: 6 }, (_, offset) => step - 2 + offset)
  .filter(index => index >= 0 && cancelledAt(index) > step))
const chart = computed(() => createChartData('waterfall', {
  data: [
    { id: 'revenue', category: '후원금', delta: sponsorship },
    ...planned.value.map(index => ({ id: index, category: expense(index), delta: amount(index) })),
    { id: 'closing', category: '마감 잔액', role: 'total' as const },
  ],
}))

watchEffect(() => {
  const remaining = planned.value.reduce((sum, index) => sum + amount(index), opening + sponsorship)
  const cancelled = Array.from({ length: 5 }, (_, offset) => step - 3 + offset).find(index => index >= 0 && cancelledAt(index) === step)
  label.value = cancelled === undefined ? `예정 지출 ${planned.value.length}건, 잔액 ${remaining}만 원`
    : `${expense(cancelled)} 취소, ${expense(step + 3)} 예정, 잔액 ${remaining}만 원`
})
</script>

<template>
  <UIWaterfallChart v-bind="chart" label="예정 지출을 반영한 예산 잔액" :opening-value="opening"
    :value-axis="{ unit: '만 원', domain: { kind: 'numeric', minimum: 0, maximum: 110 } }" :animate="{ update: true }" />
</template>
