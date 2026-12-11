<script setup lang="ts">
const { disabled = true } = defineProps<{ disabled?: boolean }>()

const variants = ['solid', 'soft', 'outline', 'ghost'] as const
</script>

<template>
  <div class="example-actions">
    <UIButton v-for="variant in variants" :key="variant" :variant :disabled>{{ variant }}</UIButton>
  </div>
</template>

<style scoped>
.example-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-sm);
}
</style>
