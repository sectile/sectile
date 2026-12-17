<script setup lang="ts">
import { ref } from 'vue'

const selectedColor = ref('#4168be')
</script>

<template>
  <UIColorPicker label="강조 색상" v-model="selectedColor" allow-alpha>
    <UIColorPickerSample><UIColorPickerSwatch role="img" /><UIColorPickerValueText /></UIColorPickerSample>
    <UIColorPickerAlphaSlider aria-label="불투명도" />
  </UIColorPicker>
</template>
