<script setup lang="ts">
const { mode = "hover" } = defineProps<{ mode?: "click" | "hover" }>();
</script>

<template>
  <UIPopover :mode="mode" trigger-label="상세 정보" title="상세 정보">
    <template #body>
      <WireframePlaceholder block size="sm" />
    </template>
  </UIPopover>
</template>
