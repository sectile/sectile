<script setup lang="ts">
import type { RulerView } from "@connextable/ui";
import { computed } from "vue";

const view = defineModel<RulerView | null>("view", { default: null });

const showRulers = defineModel<boolean>("showRulers", { default: true });

const grid = defineModel<boolean>("grid", { default: true });

const attributes = computed(() => ({
  width: 160,
  height: 100,
  unit: "mm",
  interactive: true,
  grid: grid.value || undefined,
  showRulers: showRulers.value ? undefined : false,
}));
</script>

<template>
  <UIRuler v-model:view="view" v-bind="attributes">
    <span>160 × 100</span>
  </UIRuler>
</template>
