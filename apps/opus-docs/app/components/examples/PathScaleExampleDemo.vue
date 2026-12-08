<script lang="ts">
export const calibratedLength = 120;
export const calibratedUnit = "mm";
</script>

<script setup lang="ts">
import { computed } from "vue";

const { calibrated = true } = defineProps<{ calibrated?: boolean }>();
const unit = computed(() => calibrated ? calibratedUnit : undefined);

const cut = defineModel<string | null>("cut", { default: "arch" });

const path = computed(() => cut.value === "curved"
  ? "M 12 110 C 58 110 58 22 122 22 S 194 128 268 68"
  : "M 12 116 H 84 Q 106 116 106 94 V 56 Q 106 24 138 24 H 268");
</script>

<template>
  <UIPathScale :d="path" :view-box="[0, 0, 280, 145]" :length="calibrated ? calibratedLength : undefined" :unit label="재단 경로 눈금" />
</template>
