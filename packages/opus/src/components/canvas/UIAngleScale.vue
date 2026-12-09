<script setup lang="ts">
import ScaleGraphic from "./ScaleGraphic.vue";
import type { AngleScaleProps } from "./ruler-options";

const props = withDefaults(defineProps<AngleScaleProps>(), { unit: "°" });
</script>

<template>
  <ScaleGraphic :geometry="{ ...props, type: 'angle' }" />
</template>
