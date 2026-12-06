<script setup lang="ts">
const forecast = [
  { id: "mon", day: 1, lower: 18, upper: 26 },
  { id: "tue", day: 2, lower: 16, upper: 24 },
  { id: "wed", day: 3, lower: 19, upper: 29 },
  { id: "thu", day: 4, lower: 21, upper: 31 },
  { id: "fri", day: 5, lower: 20, upper: 27 },
];
</script>

<template>
  <UIChart :dom="{ accessibilityLabel: '일별 예상 기온 범위' }">
    <UIChartCartesian>
      <UIChartXAxis id="day" field="day" scale="linear" :ticks="5" label="일차" />
      <UIChartYAxis id="temperature" scale="linear" label="기온" unit="°C" />
      <UIChartBand id="forecast" :data="forecast" x-axis="day" y-axis="temperature" label="예상 범위" />
    </UIChartCartesian>
    <UIChartPlot><UIChartRenderer /></UIChartPlot>
  </UIChart>
</template>
