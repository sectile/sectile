<script setup lang="ts">
const sections = [
  { value: "display", label: "표시 설정" },
  { value: "shortcuts", label: "단축키 설정" },
];
</script>

<template>
  <UIAccordion :items="sections" type="multiple">
    <template #panel>
      <WireframePlaceholder block size="lg" />
    </template>
  </UIAccordion>
</template>
