<script setup lang="ts">
const volume = defineModel<string>("volume", { default: "50" });
</script>

<template>
  <UISlider v-model="volume" min="0" max="100" step="25" label="볼륨" />
</template>
