<script setup lang="ts">
const requests = [
  { id: "design", team: "디자인", total: 8 },
  { id: "web", team: "웹", total: 13 },
  { id: "platform", team: "플랫폼", total: 5 },
];
</script>

<template>
  <UIBarChart label="팀별 요청 수" :data="requests" category="team" :series="[{ field: 'total', label: '요청 수' }]"
    :category-axis="{ label: '팀' }" :value-axis="{ label: '요청 수', domain: { kind: 'numeric', minimum: 0, maximum: 15 }, ticks: 4 }"
    :legend="false" />
</template>
