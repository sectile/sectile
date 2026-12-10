<script setup lang="ts">
const rows = [
  { id: "complete", value: 68, label: "완료" },
  { id: "active", value: 21, label: "진행 중" },
  { id: "pending", value: 11, label: "대기" },
] as const;
</script>

<template>
  <UIPieChart label="상태별 작업 비중" :data="rows" category="label" value="value" :inner-radius="0.57" :outer-radius="0.88"
    :center="{ label: '완료율', value: `${rows[0].value}%` }" />
</template>
