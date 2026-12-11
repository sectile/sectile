<script setup lang="ts">
import { ref } from 'vue'

const selectedColor = ref('#4168be')
</script>

<template>
  <UIColorPicker label="강조 색상" v-model="selectedColor" v-slot="{ format }">
    <div class="opus-color-format-controls">
      <UIColorPickerFormatTrigger format="hex">HEX</UIColorPickerFormatTrigger>
      <UIColorPickerFormatTrigger format="hsv">HSV</UIColorPickerFormatTrigger>
    </div>
    <div class="opus-color-sample">
      <UIColorPickerSwatch role="img" />
      <UIColorPickerTextInput aria-label="색상 값" :placeholder="format === 'hsv' ? '예: hsv(221 66% 75%)' : '예: #4168be'" />
    </div>
  </UIColorPicker>
</template>

<style scoped>
.opus-color-format-controls { display: flex; gap: var(--opus-space-xs); }
</style>
