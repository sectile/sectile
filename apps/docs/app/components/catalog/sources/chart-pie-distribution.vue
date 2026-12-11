<script lang="ts">
export const periods = [
  { name: '4월', counts: [800, 510, 290, 0] },
  { name: '5월', counts: [615, 345, 230, 410] },
  { name: '6월', counts: [540, 300, 290, 470] },
]

export const count = new Intl.NumberFormat('ko-KR')
</script>

<script setup lang="ts">
import { computed } from 'vue'

const { month = 0 } = defineProps<{ month?: number }>()

const channels = [
  { id: 'search', label: '검색' },
  { id: 'direct', label: '직접 방문' },
  { id: 'external', label: '외부 링크' },
  { id: 'referral', label: '추천' },
]

const period = computed(() => periods[month]!)

const rows = computed(() => channels.map((channel, index) => ({ ...channel, count: period.value.counts[index]! })))

</script>

<template>
  <UIPieChart tooltip label="월별 방문 경로 비중" :data="rows" category="label" value="count" :animate="{ update: true }">
    <template #tooltip="{ id, title, description }">
      <strong>{{ title }}</strong>
      <div class="opus-chart-tooltip__value">
        <span>{{ count.format(rows.find(row => row.id === id)?.count ?? 0) }}건</span>
        <strong>{{ description }}</strong>
      </div>
    </template>
  </UIPieChart>
</template>
