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
  <UILineChart label="작업 100건의 누적 완료율" :data="points" :series="[{ field: 'completed', label: '누적 완료율' }]"
    :x="{ field: 'seconds', ticks: 8, label: '경과 시간 (초)' }"
    :y="{ domain: { kind: 'numeric', minimum: 0, maximum: 100 }, ticks: 6, label: '누적 완료율 (%)' }"
    interpolation="step-after" :legend="false" />
</template>
