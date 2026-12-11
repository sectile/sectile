<script setup lang="ts">
import { ref } from 'vue'

const options = [
  { value: 'compact', label: '촘촘하게' },
  { value: 'comfortable', label: '여백 넓게' },
]

const selected = ref<string | null>('compact')

const portal = defineModel<boolean>('portal', { default: true })
</script>

<template>
  <div class="select-portal-example">
    <UISelect v-model="selected" label="목록 여백" :options="options" :portal="portal" />
  </div>
</template>

<style scoped>
.select-portal-example {
  contain: paint;
  padding: var(--opus-space-md);
  border: 1px dashed var(--opus-color-border);
  border-radius: var(--opus-control-radius);
}
</style>
