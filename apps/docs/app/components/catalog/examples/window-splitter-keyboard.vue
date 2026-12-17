<script setup lang="ts">
import { ref } from 'vue'

const size = ref('34')
</script>

<template>
  <UIWindowSplitter class="example" v-model="size" :page-step="5" label="두 패널의 너비 조정">
    <template #before>
      <WireframePlaceholder block size="lg" />
    </template>
    <template #after>
      <WireframePlaceholder block size="lg" />
    </template>
  </UIWindowSplitter>
</template>

<style scoped>
.example {
  min-block-size: 12rem;
}
</style>
