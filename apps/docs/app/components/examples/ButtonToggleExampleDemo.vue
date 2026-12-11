<script setup lang="ts">
import { ref } from 'vue'

const readonly = defineModel<boolean>('readonly', { default: false })

const disabled = defineModel<boolean>('disabled', { default: false })

const variants = ['solid', 'soft', 'outline', 'ghost'] as const

// 켜진 버튼과 꺼진 버튼을 함께 보여 주도록 variant마다 고정 상태를 따로 둡니다.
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
