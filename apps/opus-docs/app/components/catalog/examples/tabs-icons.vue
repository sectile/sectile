<script setup lang="ts">
import { LayoutDashboard, Settings } from "@lucide/vue";
import { ref } from "vue";

const tabs = [
  { value: "overview", label: "개요", icon: LayoutDashboard },
  { value: "settings", label: "설정", icon: Settings },
];
const tab = ref("overview");
</script>

<template>
  <UITabs v-model="tab" :items="tabs" label="아이콘이 있는 탭">
    <template #panel>
      <WireframePlaceholder block size="lg" />
    </template>
  </UITabs>
</template>
