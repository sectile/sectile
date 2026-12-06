<script setup lang="ts">

const traffic = [24, 32, 29, 46, 38, 56, 51, 68, 61, 77, 73, 88].map((visits, index) => ({
  id: index,
  month: `${index + 1}월`,
  visits,
}));
</script>

<template>
  <UILineChart label="월별 방문자 추이" :data="traffic" :series="[{ field: 'visits', label: '방문자 (천 명)' }]" fill="area"
    :x="{ field: 'month', scale: 'categorical', ticks: traffic.length }"
    :y="{ domain: { kind: 'numeric', minimum: 0, maximum: 100 }, ticks: 5 }" />
</template>
