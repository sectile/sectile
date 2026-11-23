<script setup lang="ts">
import { UIHostProvider, UITabs } from "@connextable/ui";
import { ref } from "vue";
const tabs = ["요약", "파일", "설정"];

const activeTab = ref(tabs[0]);
</script>

<template>
  <UIHostProvider direction="rtl">
    <div dir="rtl">
      <UITabs v-model="activeTab" :items="tabs" label="오른쪽에서 왼쪽으로 탐색" />
    </div>
  </UIHostProvider>
</template>
