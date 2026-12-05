<script setup lang="ts">
import { ref } from "vue";

const tabs = [
  { value: "overview", label: "개요" },
  { value: "activity", label: "활동" },
  { value: "settings", label: "설정" },
];
const activeTab = ref("overview");
</script>

<template>
  <UITabs v-model="activeTab" :items="tabs" label="내용 전환">
    <template #panel="{ item }">
      <p>{{ item.label }} 패널</p>
      <WireframePlaceholder block size="lg" />
    </template>
  </UITabs>
</template>
