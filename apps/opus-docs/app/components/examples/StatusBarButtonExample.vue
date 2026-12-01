<script setup lang="ts">
import { StatusBar as UIStatusBar, StatusBarButton as UIStatusBarButton, StatusBarText as UIStatusBarText } from "@connextable/ui";
import { Info, RotateCw } from "@lucide/vue";
import { ref } from "vue";

const landscape = ref(false);
</script>

<template>
  <UIStatusBar>
    <template #leading>
      <UIStatusBarText label="용지 방향" :text="landscape ? '가로 297 × 210 mm' : '세로 210 × 297 mm'" />
    </template>
    <template #trailing>
      <UIStatusBarButton :icon="RotateCw" label="용지 회전" @click="landscape = !landscape">
        회전
      </UIStatusBarButton>
      <UIPopover title="용지 규격" description="A4 규격은 210 × 297 mm입니다.">
        <template #trigger><UIStatusBarButton :icon="Info" label="용지 규격 보기" /></template>
      </UIPopover>
    </template>
  </UIStatusBar>
</template>
