<script setup lang="ts">
type Distribute = 'start' | 'center' | 'end' | 'equal' | 'grow'

const { distribute = 'start' } = defineProps<{ distribute?: Distribute }>()
const tab = defineModel<string>({ default: 'daily' })

const periods = [
  { value: 'daily', label: '일간' },
  { value: 'weekly', label: '주간 추이' },
  { value: 'monthly', label: '월간 상세 비교' },
  { value: 'quarterly', label: '분기' },
  { value: 'region', label: '지역별 현황' },
  { value: 'channel', label: '채널별 유입 경로' },
]
</script>

<template>
  <UITabs v-model="tab" :items="periods" :distribute label="집계 기간">
    <template #panel>
      <!-- Place the selected period's summary here. -->
      <WireframePlaceholder block size="lg" />
    </template>
  </UITabs>
</template>
