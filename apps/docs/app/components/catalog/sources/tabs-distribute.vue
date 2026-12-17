<script setup lang="ts">
type Distribute = 'start' | 'center' | 'end' | 'equal' | 'grow'

const { distribute = 'start' } = defineProps<{ distribute?: Distribute }>()
const tab = defineModel<string>({ default: 'daily' })

const periods = [
  { value: 'daily', label: '일간' },
  { value: 'weekly', label: '주간 추이' },
  { value: 'monthly', label: '월간 상세 비교' },
  { value: 'quarterly', label: '분기 실적' },
  { value: 'yearly', label: '연간 요약' },
  { value: 'region', label: '지역별 현황' },
  { value: 'product', label: '제품군 비교' },
  { value: 'channel', label: '채널별 유입 경로' },
  { value: 'cohort', label: '고객 코호트' },
  { value: 'exception', label: '예외 항목' },
]
</script>

<template>
  <UITabs v-model="tab" :items="periods" :distribute label="집계 기간">
    <template #panel>
      <!-- 선택한 기간의 집계를 이곳에 둡니다. -->
      <WireframePlaceholder block size="lg" />
    </template>
  </UITabs>
</template>
