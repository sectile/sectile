<script setup lang="ts">

const frequencies = [9, 18, 31, 22, 13, 5, 2];
let completed = 0;
const points = [
  { id: 0, seconds: 0, completed: 0 },
  ...frequencies.map((count, index) => {
    const seconds = (index + 1) * 5;
    return { id: seconds, seconds, completed: completed += count };
  }),
];
</script>

<template>
  <UIChart :dom="{ accessibilityLabel: '작업 100건의 누적 완료율' }">
    <UIChartCartesian>
      <UIChartXAxis id="time" scale="linear" field="seconds" :ticks="8" label="경과 시간 (초)" />
      <UIChartYAxis id="share" scale="linear" field="completed" :domain="{ kind: 'numeric', minimum: 0, maximum: 100 }" :ticks="6" label="누적 완료율 (%)" />
      <UIChartLine id="completed" :data="points" x-axis="time" y-axis="share" interpolation="step-after" label="누적 완료율 (%)" />
    </UIChartCartesian>
    <UIChartPlot><UIChartRenderer /></UIChartPlot>
  </UIChart>
</template>
