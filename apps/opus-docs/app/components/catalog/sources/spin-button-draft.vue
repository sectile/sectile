<script setup lang="ts">
const amount = defineModel<string>("amount", { default: "24" });
</script>

<template>
  <UISpinButton v-model="amount" min="0" max="120" step="0.5" label="예상 처리 시간" placeholder="예: 12.5" unit="분" layout="field" />
</template>
