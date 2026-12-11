<script setup lang="ts">
defineProps<{ value: string | number; label: string }>()
</script>

<template>
  <div class="opus-chart-center">
    <span class="opus-chart-center__summary">{{ value }} {{ label }}</span>
    <Transition name="opus-chart-center-content">
      <div :key="`${value}|${label}`" class="opus-chart-center__content" aria-hidden="true">
        <strong>{{ value }}</strong>
        <span>{{ label }}</span>
      </div>
    </Transition>
  </div>
</template>
