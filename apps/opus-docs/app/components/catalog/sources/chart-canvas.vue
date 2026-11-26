<script setup lang="ts">
const samples = Array.from({ length: 960 }, (_, id) => ({
  id,
  time: id / 4,
  amplitude: Math.sin(id * 0.16),
}));
</script>

<template>
  <UIChart v-for="scale in [1, 0.25]" :key="scale" :dom="{
    accessibilityLabel: `진동 센서 파형, 렌더 배율 ${scale}`,
    renderPolicy: { type: 'fixed', renderScale: scale },
  }">
    <UIChartCartesian>
      <UIChartXAxis id="time" scale="linear" field="time" label="시간 (ms)" />
      <UIChartYAxis id="amplitude" scale="linear" field="amplitude" label="진폭 (V)" />
      <UIChartLine id="waveform" :data="samples" x-axis="time" y-axis="amplitude" label="진폭" />
    </UIChartCartesian>
    <UIChartPlot><UIChartRenderer /></UIChartPlot>
  </UIChart>
</template>
