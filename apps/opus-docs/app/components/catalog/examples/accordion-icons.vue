<script setup lang="ts">
import { Archive, Settings } from "@lucide/vue";
import { ref } from "vue";

const sections = [
  { value: "general", label: "일반", icon: Settings },
  { value: "archive", label: "보관", icon: Archive },
];
const opened = ref<string | readonly string[]>("general");
</script>

<template>
  <UIAccordion v-model="opened" :items="sections" type="single" collapsible>
    <template #panel>
      <WireframePlaceholder block size="lg" />
    </template>
  </UIAccordion>
</template>
