<script setup lang="ts">
import { StatusBar as UIStatusBar, StatusBarText as UIStatusBarText } from "@connextable/ui";
import { Check } from "@lucide/vue";
</script>

<template>
  <UIStatusBar>
    <template #leading>
      <UIStatusBarText label="캔버스 크기" text="210 × 297 mm" />
      <UIStatusBarText :icon="Check" tone="success" text="저장됨" />
    </template>
    <template #trailing>
      <UIStatusBarText label="캔버스 배율" text="100%" />
    </template>
  </UIStatusBar>
</template>
