<script lang="ts">
export const orientations = ["horizontal", "vertical"] as const;
</script>

<script setup lang="ts">
import { computed } from "vue";

const value = defineModel<string>("value", { default: "40" });

const orientation = defineModel<string | null>("orientation", { default: "horizontal" });

const readonly = defineModel<boolean>("readonly", { default: false });

const rightToLeft = defineModel<boolean>("rightToLeft", { default: false });

const attributes = computed(() => ({
  min: "0",
  max: "100",
  step: "1",
  label: "밝기",
  orientation: orientations.find(value => value === orientation.value),
  direction: rightToLeft.value ? "rtl" as const : undefined,
  readonly: readonly.value || undefined,
}));
</script>

<template>
  <UISlider v-model="value" v-bind="attributes" />
</template>
