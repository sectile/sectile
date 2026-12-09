<script setup lang="ts">
import ScaleGraphic from "./ScaleGraphic.vue";
import type { PathScaleProps } from "./ruler-options";

const props = defineProps<PathScaleProps>();
</script>

<template>
  <ScaleGraphic :geometry="{ ...props, type: 'path' }" />
</template>
