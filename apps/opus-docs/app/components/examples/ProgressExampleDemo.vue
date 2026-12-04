<script setup lang="ts">
import { ref } from "vue";

const progress = ref(25);
</script>

<template>
  <div class="progress-example">
    <UIProgress label="검사 진행률" :value="progress" show-value />
    <UIButton size="sm" :disabled="progress === 100" @click="progress += 25">검사 한 단계 완료</UIButton>
  </div>
</template>

<style scoped>
.progress-example {
  display: grid;
  gap: var(--ui-space-md);
}

.progress-example > button { justify-self: start; }
</style>
