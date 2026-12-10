<script setup lang="ts">

const requests = [
  { id: "support", team: "고객 지원", count: 42 },
  { id: "platform", team: "플랫폼", count: 31 },
  { id: "design", team: "디자인", count: 24 },
  { id: "operations", team: "운영", count: 16 },
  { id: "research", team: "리서치", count: 9 },
];
</script>

<template>
  <UIBarChart label="팀별 요청 건수 순위" :data="requests" category="team" :series="[{ field: 'count', label: '요청 수' }]"
    orientation="horizontal" :legend="false" :category-axis="{ ticks: requests.length }"
    :value-axis="{ label: '요청 수', unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 50 }, ticks: 6 }" />
</template>
