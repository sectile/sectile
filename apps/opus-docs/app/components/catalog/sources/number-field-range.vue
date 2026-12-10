<script setup lang="ts">
const value = defineModel<string | null>("value", { default: "50" });
</script>

<template>
  <UINumberField v-model="value" aria-label="할인율 (%)" min="0" max="100" placeholder="예: 10" />
</template>
