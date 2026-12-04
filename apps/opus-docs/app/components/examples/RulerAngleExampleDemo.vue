<script setup lang="ts">
const { end = 180, rotation = 0 } = defineProps<{ end?: number; rotation?: number }>();
</script>

<template>
  <UIRuler :geometry="{ type: 'angle', end, rotation }" :step="15" :major-every="2" label="각도 눈금" />
</template>
