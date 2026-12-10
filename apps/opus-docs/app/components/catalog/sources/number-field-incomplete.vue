<script setup lang="ts">
const value = defineModel<string | null>("value", { default: "2" });
</script>

<template>
  <UINumberField v-model="value" aria-label="온도 편차 (°C)" placeholder="예: -3" />
</template>
