<script setup lang="ts">
import { PanelBottom } from "@lucide/vue";
</script>

<template>
  <UISheet
    trigger-label="하단 시트 열기"
    :trigger-icon="PanelBottom"
    title="하단 시트"
  >
    <template #body><WireframePlaceholder block size="lg" /></template>
    <template #actions="{ close }">
      <UIButton variant="outline" @click="close()">닫기</UIButton>
    </template>
  </UISheet>
</template>
