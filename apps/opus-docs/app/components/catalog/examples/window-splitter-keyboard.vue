<script setup lang="ts">
import { ref } from "vue";

const size = ref("34");
</script>

<template>
  <UIWindowSplitter v-model="size" :page-step="50" label="두 패널의 너비 조정" style="min-block-size: 12rem">
    <template #before>
      <WireframePlaceholder block size="lg" />
    </template>
    <template #after>
      <WireframePlaceholder block size="lg" />
    </template>
  </UIWindowSplitter>
</template>
