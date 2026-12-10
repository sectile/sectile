<script setup lang="ts">
const value = defineModel<string>("value", { default: "40" });

const formatValue = (value: string) => `${value} 퍼센트`;
</script>

<template>
  <UISlider v-model="value" label="음량" min="0" max="100" step="1" :format-value="formatValue" />
</template>
