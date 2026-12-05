<script setup lang="ts">
import { ref } from "vue";

const items = [
  { value: "overview", label: "개요" },
  { value: "activity", label: "활동" },
  { value: "settings", label: "설정" },
];

const activeTab = ref("overview");
</script>

<template>
  <UITabs v-model="activeTab" :items="items" orientation="vertical" label="세로 탭">
    <template #panel>
      <WireframePlaceholder block size="lg" />
    </template>
  </UITabs>
</template>
