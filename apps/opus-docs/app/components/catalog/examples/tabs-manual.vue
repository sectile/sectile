<script setup lang="ts">
import { ref } from "vue";

const activeTab = ref("summary");
const items = [
  { value: "summary", label: "요약" },
  { value: "history", label: "변경 내역" },
];
</script>

<template>
  <UITabs v-model="activeTab" :items="items" label="수동 활성화 탭" activation-mode="manual">
    <template #panel="{ item }">
      <p>{{ item.label }} 패널</p>
      <WireframePlaceholder block size="lg" />
    </template>
  </UITabs>
</template>
