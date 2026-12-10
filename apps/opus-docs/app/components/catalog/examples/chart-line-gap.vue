<script setup lang="ts">
const observations = [
  { id: "mon", day: 1, count: 64 },
  { id: "tue", day: 2, count: 73 },
  { id: "wed", day: 3, count: null },
  { id: "thu", day: 4, count: 58 },
  { id: "fri", day: 5, count: 82 },
];
</script>

<template>
  <UILineChart label="관측 공백이 있는 일별 요청" :data="observations" :series="[{ field: 'count', label: '요청' }]"
    :x="{ field: 'day', ticks: 5, label: '일차' }" :y="{ label: '요청', unit: '건' }" :legend="false" />
</template>
