<script setup lang="ts">
const filter = defineModel<string | null>('filter', { default: 'film' })
const strength = defineModel<string>('strength', { default: '60' })
const filters = [
  { value: 'film', label: '필름' },
  { value: 'mono', label: '흑백' },
  { value: 'warm', label: '따뜻하게' },
]
</script>

<template>
  <div class="photo-tools">
    <UISelect v-model="filter" class="photo-tools__filter" :options="filters" label="필터" />
    <UISlider v-model="strength" class="photo-tools__strength" variant="outline" min="0" max="100" label="필터 세기" />
  </div>
</template>

<style scoped>
.photo-tools { display: flex; flex-wrap: wrap; gap: var(--opus-space-sm); }
.photo-tools__filter { inline-size: 9rem; }
.photo-tools__strength { inline-size: 14rem; }
</style>
