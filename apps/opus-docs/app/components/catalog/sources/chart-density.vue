<script setup lang="ts">
const centers = [[25, 65], [58, 45], [78, 72]] as const;
const calls = centers.flatMap(([x, y], cluster) => Array.from({ length: 128 }, (_, index) => {
  const angle = index * 2.39996;
  const radius = 12 * Math.sqrt(index / 128);
  return { id: `${cluster}-${index}`, time: x + Math.cos(angle) * radius, score: y + Math.sin(angle) * radius };
}));
</script>

<template>
  <UIChart :dom="{ accessibilityLabel: '상담 시간과 점수', renderPolicy: { type: 'fixed', maximumRepresentatives: 110 } }">
    <UIChartCartesian>
      <UIChartXAxis id="time" scale="linear" field="time" label="상담 시간 (분)" />
      <UIChartYAxis id="score" scale="linear" field="score" label="점수" />
      <UIChartScatter id="calls" :data="calls" x-axis="time" y-axis="score" projection="density" label="상담 점수" />
    </UIChartCartesian>
    <UIChartPlot><UIChartRenderer /></UIChartPlot>
  </UIChart>
</template>
