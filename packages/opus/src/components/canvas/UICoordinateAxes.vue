<script setup lang="ts">
import ScaleGraphic from "./ScaleGraphic.vue";
import type { CoordinateAxesProps } from "./ruler-options";

const props = defineProps<CoordinateAxesProps>();
</script>

<template>
  <ScaleGraphic :geometry="{ ...props, type: 'space' }" />
</template>
