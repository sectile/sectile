<script lang="ts">
export const orientations = ["horizontal", "vertical"] as const;
</script>

<script setup lang="ts">
import { computed, ref } from "vue";

const thumbs = ["시작값", "끝값"];

const values = ref(["120", "340"]);

const orientation = defineModel<string | null>("orientation", { default: "horizontal" });

const rightToLeft = defineModel<boolean>("rightToLeft", { default: false });

const attributes = computed(() => ({
  min: "50",
  max: "500",
  step: "10",
  label: "선택 범위",
  orientation: orientations.find(value => value === orientation.value),
  direction: rightToLeft.value ? "rtl" as const : undefined,
}));
</script>

<template>
  <UIMultiThumbSlider v-model="values" :thumbs="thumbs" :get-thumb-label="thumb => thumb" v-bind="attributes" />
</template>
