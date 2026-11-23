<script setup lang="ts">
import { UITabs } from "@connextable/ui";
import { ref } from "vue";

const items = [
  { value: "overview", label: "개요", description: "개요" },
  { value: "activity", label: "활동", description: "활동" },
  { value: "settings", label: "설정", description: "설정" },
];

const activeTab = ref("overview");
</script>

<template>
  <UITabs v-model="activeTab" :items="items" :disabled-items="['activity']" label="문서 정보" />
</template>
