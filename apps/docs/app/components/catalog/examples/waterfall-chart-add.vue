<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const visible = 6
const incomes = ['상품 매출', '보너스', '광고 수익', '구독료', '제휴 수익', '이자 수익']
const expenses = ['수수료', '운송비', '포장비', '광고비', '반품 처리', '보관료']
// To keep the balance within a range, each settlement picks its resulting balance first and uses the difference from the previous one as its change.
// Balances alternate between odd and even, so no settlement has a zero change.
const balance = (index: number) => 2 * Math.round(30 + 12 * Math.sin(index * 0.8) + 6 * Math.sin(index * 2.1)) + Math.abs(index % 2)
function settlement(index: number) {
  const delta = balance(index) - balance(index - 1)
  return { id: index, category: (delta >= 0 ? incomes : expenses)[index % 6]!, delta }
}

const last = computed(() => 1 + step)
const first = computed(() => Math.max(0, last.value - visible + 1))
// Show only the latest six settlements; the ones that leave carry over into the opening balance.
const opening = computed(() => balance(first.value - 1))
const chart = computed(() => createChartData('waterfall', {
  data: [
    ...Array.from({ length: last.value - first.value + 1 }, (_, offset) => settlement(first.value + offset)),
    { id: 'closing', category: '마감 잔액', role: 'total' as const },
  ],
}))

watchEffect(() => {
  const { category, delta } = settlement(last.value)
  label.value = `${category} ${delta >= 0 ? '+' : ''}${delta}만 원 반영, 마감 잔액 ${balance(last.value)}만 원`
})
</script>

<template>
  <UIWaterfallChart v-bind="chart" label="정산 반영 후 마감 잔액" :opening-value="opening"
    :value-axis="{ unit: '만 원', domain: { kind: 'numeric', minimum: 0, maximum: 125 } }" :animate="{ update: true }" />
</template>
