<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const departments = { operations: '운영', product: '제품', training: '교육', marketing: '마케팅' } as const
const requests = [
  ['operations', '인프라'], ['product', '개발'], ['operations', '고객 지원'], ['product', '설계'], ['operations', '보안 점검'],
  ['training', '워크숍'], ['training', '온보딩'], ['product', '품질 검증'], ['marketing', '캠페인'], ['operations', '장애 대응'],
  ['marketing', '행사'], ['training', '직무 교육'], ['product', '사용자 조사'], ['marketing', '콘텐츠 제작'], ['operations', '데이터 백업'],
] as const
const visible = 8

// 예산 요청이 차례로 승인됩니다. 같은 승인 번호는 언제나 같은 부문과 금액(억 원)을 냅니다.
function item(index: number) {
  const [parentID, name] = requests[index % requests.length]!
  return { id: `item-${index}`, parentID, label: name, weight: Math.round(24 + 10 * Math.sin(index * 1.3) + 5 * Math.sin(index * 2.9)) }
}
// 최근 승인 8건을 보여 주고, 새 항목이 들어오면 가장 오래된 항목이 빠집니다.
function approved(last: number) {
  const first = Math.max(0, last - visible + 1)
  return Array.from({ length: last - first + 1 }, (_, offset) => item(first + offset))
}

const items = computed(() => approved(step + 3))
const chart = computed(() => createChartData('hierarchy', {
  data: [
    { id: 'budget', parentID: null, label: '예산' },
    // 승인된 항목이 있는 부문만 상자로 나타납니다.
    ...Object.entries(departments).filter(([id]) => items.value.some(({ parentID }) => parentID === id))
      .map(([id, name]) => ({ id, parentID: 'budget', label: name })),
    ...items.value,
  ],
}))

watchEffect(() => {
  if (step === 0) {
    label.value = `승인 항목 ${items.value.length}건`
    return
  }
  const added = items.value.at(-1)!
  const department = departments[added.parentID]
  const opened = !approved(step + 2).some(({ parentID }) => parentID === added.parentID)
  label.value = `${opened ? `${department} 부문과` : `${department}에`} ${added.label} 추가, 최근 승인 ${items.value.length}건 표시`
})
</script>

<template>
  <UIHierarchyChart v-bind="chart" label="부문과 세부 항목이 추가되는 예산 트리맵" :animate="{ update: true }" />
</template>
