<script setup lang="ts">
import { UIAccordion } from "@connextable/ui";

const items = [
  { value: "general", label: "기본 설정", description: "프로젝트 이름과 기본 언어를 관리합니다." },
  { value: "deployments", label: "배포 설정", description: "기본 브랜치와 검토 후 배포 규칙을 설정합니다." },
  { value: "danger", label: "프로젝트 삭제", description: "프로젝트와 연결된 배포 기록을 삭제합니다.", disabled: true },
];
</script>

<template>
  <UIAccordion :items="items" type="single" collapsible />
</template>
