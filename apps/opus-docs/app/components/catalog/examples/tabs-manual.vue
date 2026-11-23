<script setup lang="ts">
import { UITabs } from "@connextable/ui";
import { ref } from "vue";

const activeTab = ref("summary");
const items = [
  { value: "summary", label: "요약", description: "검토 중인 문서입니다." },
  { value: "history", label: "변경 내역", description: "오전 10시에 제목을 변경했습니다." },
];
</script>

<template>
  <UITabs v-model="activeTab" :items="items" label="문서 정보" activation-mode="manual" />
</template>
