<script setup lang="ts">
import type { CanvasViewportView } from '@sectile/opus'

const view = defineModel<CanvasViewportView | null>('view', { default: null })

const { rulersVisible = true, grid = true, upward } = defineProps<{ rulersVisible?: boolean; grid?: boolean; upward?: boolean }>()
</script>

<template>
  <UICanvasViewport v-model:view="view" :width="160" :height="100" :grid="grid"
    :rulers="{ unit: 'mm', visible: rulersVisible, x: { start: -20, step: 5 }, y: { step: 5, reverse: upward } }">
    <!-- Artwork content -->
  </UICanvasViewport>
</template>
