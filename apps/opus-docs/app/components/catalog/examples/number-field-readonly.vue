<script setup lang="ts">
import { ref } from "vue";

const length = ref<string | null>("12");
</script>

<template>
  <UINumberField v-model="length" aria-label="확정된 수량" readonly />
</template>
