<script lang="ts">
export const size = { x: 120, y: 80, z: 60 };

export const unit = "mm";
</script>

<script setup lang="ts">
import type { RulerSpaceGeometry } from "@connextable/ui";
import { computed } from "vue";

const projection = defineModel<string | null>("projection", { default: "orthographic" });

const viewpoint = defineModel<string | null>("viewpoint", { default: "diagonal" });

const geometry = computed<RulerSpaceGeometry>(() => ({
  type: "space", size,
  azimuth: viewpoint.value === "raised" ? 120 : 35,
  elevation: viewpoint.value === "raised" ? 58 : 25,
  projection: projection.value === "perspective" ? "perspective" : "orthographic",
}));
</script>

<template>
  <UIRuler :geometry="geometry" :step="10" :major-every="2" :unit="unit" label="3차원 좌표 눈금" />
</template>
