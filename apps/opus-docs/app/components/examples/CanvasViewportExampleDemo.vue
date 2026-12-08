<script setup lang="ts">
import type { CanvasViewportView } from "@connextable/ui";

const view = defineModel<CanvasViewportView | null>("view", { default: null });

const rulersVisible = defineModel<boolean>("rulersVisible", { default: true });

const grid = defineModel<boolean>("grid", { default: true });
</script>

<template>
  <UICanvasViewport v-model:view="view" :width="160" :height="100" :grid="grid"
    :rulers="{ unit: 'mm', visible: rulersVisible, x: { start: -20, step: 5 }, y: { step: 5 } }">
    <!-- 작업물 콘텐츠 -->
  </UICanvasViewport>
</template>
