<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const departments = { operations: '운영', research: '연구', projects: '단기 사업' } as const
const plans = [
  ['operations', '시설'], ['research', '조사'], ['operations', '고객 지원'], ['projects', '팝업'], ['projects', '행사'], ['research', '시제품'],
  ['operations', '인프라'], ['research', '실험'], ['projects', '전시'], ['projects', '설명회'], ['operations', '보안 점검'], ['research', '사용자 테스트'],
] as const

// The same item number always gives the same division and amount (in 100 million won).
function item(index: number) {
  const [parentID, name] = plans[index % plans.length]!
  return { id: `item-${index}`, parentID, label: name, weight: Math.round(22 + 9 * Math.sin(index * 1.4) + 4 * Math.sin(index * 2.6)) }
}

// Each step drops the oldest item from the budget; every third step adds three new items.
const batch = computed(() => 3 * Math.floor(step / 3))
const items = computed(() => Array.from({ length: batch.value + 6 - step }, (_, offset) => item(step + offset)))
const chart = computed(() => createChartData('hierarchy', {
  data: [
    { id: 'budget', parentID: null, label: '예산' },
    // A division with no items left leaves as well.
    ...Object.entries(departments).filter(([id]) => items.value.some(({ parentID }) => parentID === id))
      .map(([id, name]) => ({ id, parentID: 'budget', label: name })),
    ...items.value,
  ],
}))

watchEffect(() => {
  if (step === 0) {
    label.value = `예산 항목 ${items.value.length}건`
    return
  }
  const removed = item(step - 1)
  const closed = !items.value.some(({ parentID }) => parentID === removed.parentID)
  label.value = `${removed.label} 제외${closed ? `, ${departments[removed.parentID]} 부문도 제외` : ''}`
    + (step === batch.value ? ', 새 항목 3건 반영' : `, 남은 항목 ${items.value.length}건`)
})
</script>

<template>
  <UIHierarchyChart v-bind="chart" label="제외 항목이 반영된 예산 선버스트" layout="sunburst" :animate="{ update: true }" />
</template>
