<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

type Summary = readonly [number, number, number, number, number]
const regions = [
  { id: 'city', category: '도심', profile: [2, 12, 19, 27, 41] },
  { id: 'suburb', category: '교외', profile: [5, 13, 31, 39, 52] },
  { id: 'new-town', category: '신도시', profile: [4, 14, 24, 33, 47] },
  { id: 'industrial', category: '공단', profile: [6, 16, 26, 36, 50] },
  { id: 'mountain', category: '산간', profile: [18, 31, 46, 58, 72] },
  { id: 'island', category: '도서', profile: [22, 33, 50, 60, 70] },
] as const
// Each weekly count shifts the distribution a little; the same week always gives the same values.
function weekly(profile: Summary, region: number) {
  const scale = 1 + 0.06 * Math.sin(step * 1.1 + region)
  const shift = 1.5 * Math.sin(step * 0.53 + region * 2)
  const at = (index: 0 | 1 | 2 | 3 | 4) => Math.max(0, Math.round(profile[index] * scale + shift))
  return [at(0), at(1), at(2), at(3), at(4)] as const
}
// From the second week, one low-volume region falls short of the sample threshold and leaves that week's comparison.
const sparse = [4, 5, 2, 3]
const short = (week: number) => week === 0 ? -1 : sparse[week * 3 % sparse.length]!

const chart = computed(() => createChartData('box-plot', {
  data: regions.flatMap(({ id, category, profile }, region) =>
    region === short(step) ? [] : [{ id, category, summary: weekly(profile, region) }]),
}))

watchEffect(() => {
  const week = `${step + 1}주차 집계`
  const excluded = regions[short(step)]?.category
  const returned = step > 1 ? regions[short(step - 1)]!.category : undefined
  label.value = !excluded ? `${week}, 전체 ${regions.length}개 지역 비교`
    : `${week}, ${excluded} 표본 부족으로 제외${returned ? `, ${returned} 다시 포함` : ''}`
})
</script>

<template>
  <UIBoxPlotChart v-bind="chart" label="지역별 평균 배송 소요 시간의 분포"
    :value-axis="{ label: '소요 시간', unit: '시간', domain: { kind: 'numeric', minimum: 0, maximum: 80 }, ticks: 5 }" :animate="{ update: true }" />
</template>
