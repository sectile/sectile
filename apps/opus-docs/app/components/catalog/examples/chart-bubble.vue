<script setup lang="ts">
const services = [
  { id: "검색", latency: 120, availability: 99.2, requests: 8240 },
  { id: "주문", latency: 181, availability: 99.6, requests: 2180 },
  { id: "알림", latency: 95, availability: 99.5, requests: 5420 },
  { id: "인증", latency: 71, availability: 99.8, requests: 12100 },
];
const size = { getValue: (service: typeof services[number]) => service.requests, maximumRadius: 24 };
</script>

<template>
  <UIChart :dom="{ accessibilityLabel: '서비스별 응답 시간, 가용성과 요청량' }">
    <UIChartCartesian>
      <UIChartXAxis id="latency" field="latency" scale="linear" label="응답 시간" unit="ms" />
      <UIChartYAxis id="availability" field="availability" scale="linear" label="가용성" unit="%" />
      <UIChartScatter id="services" :data="services" :size x-axis="latency" y-axis="availability" />
    </UIChartCartesian>
    <UIChartPlot><UIChartRenderer /></UIChartPlot>
    <template #tooltip="{ label, info }"><strong>{{ label }}</strong> 요청 {{ info?.size }}건</template>
  </UIChart>
</template>
