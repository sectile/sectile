<script setup lang="ts">
const details = [
  { id: "version", label: "릴리스 버전", value: "1.4.0" },
  { id: "branch", label: "대상 브랜치", value: "main" },
  { id: "checks", label: "남은 확인 항목", value: 0 },
  { id: "scheduled", label: "배포 예정일", value: null },
];
</script>

<template>
  <UIDescriptionList :items="details" empty-value="미정" />
</template>
