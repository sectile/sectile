<script setup lang="ts">
import { StatusBar as UIStatusBar, StatusBarButton as UIStatusBarButton, StatusBarText as UIStatusBarText } from "@connextable/ui";
import { Minus, Plus } from "@lucide/vue";
import { ref } from "vue";

const zoom = ref(100);
</script>

<template>
  <UIStatusBar>
    <template #leading><UIStatusBarText text="210 × 297 mm" label="캔버스 크기" /></template>
    <template #trailing>
      <div class="zoom-controls" role="group" aria-label="캔버스 배율">
        <UIStatusBarButton :icon="Minus" label="축소" :disabled="zoom <= 50" @click="zoom -= 10" />
        <UIStatusBarText :text="`${zoom}%`" />
        <UIStatusBarButton :icon="Plus" label="확대" :disabled="zoom >= 150" @click="zoom += 10" />
      </div>
    </template>
  </UIStatusBar>
</template>

<style scoped>
.zoom-controls {
  display: grid;
  grid-template-columns: auto 5ch auto;
  align-items: center;
  justify-items: center;
}
</style>
