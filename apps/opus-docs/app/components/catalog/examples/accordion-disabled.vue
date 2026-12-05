<script setup lang="ts">
const items = [
  { value: "general", label: "기본 설정" },
  { value: "display", label: "표시 설정" },
  { value: "advanced", label: "고급 설정", disabled: true },
];
</script>

<template>
  <UIAccordion :items="items" type="single" collapsible>
    <template #panel>
      <WireframePlaceholder block size="lg" />
    </template>
  </UIAccordion>
</template>
