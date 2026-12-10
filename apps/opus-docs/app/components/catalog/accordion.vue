<script setup lang="ts">
import { ref } from "vue";

const openSection = ref<string | readonly string[]>("general");
const items = [
  { value: "general", label: "기본 설정" },
  { value: "display", label: "표시 설정" },
  { value: "shortcuts", label: "단축키 설정" },
];
</script>

<template>
  <UIAccordion v-model="openSection" :items="items" type="single" collapsible>
    <template #panel>
      <WireframePlaceholder block size="lg" />
    </template>
  </UIAccordion>
</template>
