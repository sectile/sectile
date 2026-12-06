<script setup lang="ts">

const channels = [
  { field: "web", label: "웹" },
  { field: "app", label: "앱" },
  { field: "partner", label: "제휴" },
] as const;
const months = [
  { month: "4월", web: 820, app: 430, partner: 310 },
  { month: "5월", web: 760, app: 580, partner: 290 },
  { month: "6월", web: 960, app: 710, partner: 385 },
  { month: "7월", web: 910, app: 920, partner: 450 },
  { month: "8월", web: 1050, app: 1120, partner: 520 },
];
</script>

<template>
  <UIBarChart label="월별 채널별 주문 건수" :data="months" category="month" :series="channels" placement="grouped"
    :get-id="row => row.month" :value-axis="{ label: '주문 수', unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 1200 }, ticks: 5 }" />
</template>
