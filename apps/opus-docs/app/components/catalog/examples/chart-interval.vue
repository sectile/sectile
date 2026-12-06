<script setup lang="ts">
const schedules = [
  { id: "설계", lane: "설계", start: Date.UTC(2026, 11, 7), end: Date.UTC(2026, 11, 10) },
  { id: "구현", lane: "구현", start: Date.UTC(2026, 11, 9), end: Date.UTC(2026, 11, 15) },
  { id: "검토", lane: "검토", start: Date.UTC(2026, 11, 14), end: Date.UTC(2026, 11, 18) },
];
</script>

<template>
  <UIChart :dom="{ accessibilityLabel: '업무별 일정' }">
    <UIChartCartesian>
      <UIChartXAxis id="date" scale="temporal" label="날짜" />
      <UIChartYAxis id="lane" scale="categorical" />
      <UIChartInterval id="schedule" :data="schedules" x-axis="date" y-axis="lane" />
    </UIChartCartesian>
    <UIChartPlot><UIChartRenderer /></UIChartPlot>
  </UIChart>
</template>
