<script setup lang="ts">
const traffic = [
  { day: "월", visits: 62 },
  { day: "화", visits: 74 },
  { day: "수", visits: 68 },
  { day: "목", visits: 81 },
  { day: "금", visits: 93 },
];
</script>

<template>
  <UILineChart label="요일별 방문 추이" :data="traffic" :series="[{ field: 'visits', label: '방문 수' }]"
    :x="{ field: 'day', scale: 'categorical' }" :y="{ label: '방문 수', unit: '회' }" />
</template>
