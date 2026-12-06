<script setup lang="ts">
const changes = [
  { region: "동부", online: 18, retail: 7 },
  { region: "서부", online: -8, retail: -13 },
  { region: "남부", online: 12, retail: -4 },
];
const channels = [{ field: "online", label: "온라인" }, { field: "retail", label: "매장" }] as const;
</script>

<template>
  <UIBarChart label="지역과 채널별 주문 증감" :data="changes" category="region" :series="channels" placement="stacked"
    :value-axis="{ label: '주문 증감', unit: '건', domain: { kind: 'numeric', minimum: -30, maximum: 30 }, ticks: 7 }" />
</template>
