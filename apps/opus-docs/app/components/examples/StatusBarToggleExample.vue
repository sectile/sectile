<script setup lang="ts">
import { StatusBar as UIStatusBar, StatusBarText as UIStatusBarText, StatusBarToggle as UIStatusBarToggle } from "@connextable/ui";
import { Magnet } from "@lucide/vue";
import { ref } from "vue";

const snapping = ref(true);
</script>

<template>
  <UIStatusBar>
    <template #leading>
      <UIStatusBarText :text="snapping ? '격자에 맞춤' : '자유 배치'" />
    </template>
    <template #trailing>
      <UIStatusBarToggle v-model="snapping" :icon="Magnet" label="스냅">스냅</UIStatusBarToggle>
    </template>
  </UIStatusBar>
</template>
