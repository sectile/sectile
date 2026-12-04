<script setup lang="ts">
const block = defineModel<boolean>("block", { default: true });

const label = "결제 단계로 이동";
</script>

<template>
  <UIButton :block="block">{{ label }}</UIButton>
</template>
