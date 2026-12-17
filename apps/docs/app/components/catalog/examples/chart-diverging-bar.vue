<script setup lang="ts">
const changes = [
  { id: 'hosting', area: '호스팅', change: -24 },
  { id: 'storage', area: '저장소', change: 12 },
  { id: 'network', area: '네트워크', change: -8 },
  { id: 'compute', area: '연산', change: 28 },
  { id: 'monitoring', area: '모니터링', change: 5 },
]
// Items whose cost rose use a warm color; items whose cost fell keep the default series color.
const styles = {
  byId: new Map(changes.filter(({ change }) => change > 0)
    .map(({ id }) => [id, { bar: { fill: 'var(--opus-color-chart-series-2)' } }])),
}
</script>

<template>
  <UIBarChart label="서비스별 비용 증감" :data="changes" category="area" :series="[{ field: 'change', label: '비용 증감' }]"
    :legend="false" :styles :value-axis="{ label: '전월 대비 (만 원)', domain: { kind: 'numeric', minimum: -30, maximum: 30 }, ticks: 7 }" />
</template>
