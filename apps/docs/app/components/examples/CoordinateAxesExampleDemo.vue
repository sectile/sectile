<script lang="ts">
export const size = { x: 120, y: 80, z: 60 }

export const unit = 'mm'
</script>

<script setup lang="ts">
const { projection = 'orthographic', viewpoint = 'diagonal' } = defineProps<{ projection?: string | null; viewpoint?: string | null }>()
</script>

<template>
  <UICoordinateAxes :size :azimuth="viewpoint === 'raised' ? 120 : 35" :elevation="viewpoint === 'raised' ? 58 : 25"
    :projection="projection === 'perspective' ? 'perspective' : 'orthographic'" :step="10" :major-every="2" :unit label="3차원 좌표축" />
</template>
