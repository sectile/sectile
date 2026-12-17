<script setup lang="ts">
import { ref } from 'vue'

const { readonly = false, disabled = false } = defineProps<{ readonly?: boolean; disabled?: boolean }>()

const variants = ['solid', 'soft', 'outline', 'ghost'] as const

// Keep a fixed state per variant so both on and off buttons are shown together.
const pinned = ref<Record<(typeof variants)[number], boolean>>({ solid: true, soft: false, outline: true, ghost: false })
</script>

<template>
  <div class="example-actions">
    <UIToggleButton v-for="variant in variants" :key="variant" v-model="pinned[variant]" :variant
      :readonly="readonly || undefined" :disabled="disabled || undefined">
      {{ variant }} 고정
    </UIToggleButton>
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
