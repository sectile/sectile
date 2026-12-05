<script setup lang="ts">
defineProps<{ variant?: "spoke" | "wave" | "arc" }>();
</script>

<template>
  <UISpinner :variant="variant" label="불러오는 중" />
</template>
