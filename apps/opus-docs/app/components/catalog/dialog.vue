<script setup lang="ts">
import { Info } from "@lucide/vue";
</script>

<template>
  <UIDialog trigger-label="대화상자 열기" :trigger-icon="Info" title="대화상자"
    description="대화상자가 열려 있는 동안 배경 화면은 조작할 수 없습니다.">
    <template #body><WireframePlaceholder block size="lg" /></template>
  </UIDialog>
</template>
