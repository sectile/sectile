<script setup lang="ts">
const services = [
  { id: '검색', latency: 120, availability: 99.2, requests: 8240 },
  { id: '주문', latency: 181, availability: 99.6, requests: 2180 },
  { id: '알림', latency: 95, availability: 99.5, requests: 5420 },
  { id: '인증', latency: 71, availability: 99.8, requests: 12100 },
]
</script>

<template>
  <UIScatterChart tooltip label="서비스별 응답 시간, 가용성과 요청량" :data="services"
    :x="{ field: 'latency', label: '응답 시간', unit: 'ms' }" :y="{ field: 'availability', label: '가용성', unit: '%' }"
    :size="{ field: 'requests', maximumRadius: 24 }">
    <template #tooltip="{ id, info }"><strong>{{ id }}</strong> 요청 {{ info?.size }}건</template>
  </UIScatterChart>
</template>
