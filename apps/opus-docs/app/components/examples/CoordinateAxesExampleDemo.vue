<script lang="ts">
export const size = { x: 120, y: 80, z: 60 };

export const unit = "mm";
</script>

<script setup lang="ts">
const projection = defineModel<string | null>("projection", { default: "orthographic" });

const viewpoint = defineModel<string | null>("viewpoint", { default: "diagonal" });
</script>

<template>
  <UICoordinateAxes :size :azimuth="viewpoint === 'raised' ? 120 : 35" :elevation="viewpoint === 'raised' ? 58 : 25"
    :projection="projection === 'perspective' ? 'perspective' : 'orthographic'" :step="10" :major-every="2" :unit label="3차원 좌표축" />
</template>
