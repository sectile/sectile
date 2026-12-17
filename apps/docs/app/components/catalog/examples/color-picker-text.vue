<script setup lang="ts">
import { ref } from 'vue'

const selectedColor = ref('#4168be')
</script>

<template>
  <UIColorPicker label="강조 색상" v-model="selectedColor">
    <UIColorPickerSample><UIColorPickerSwatch role="img" /><UIColorPickerTextInput aria-label="HEX 색상" placeholder="예: #4168be" /></UIColorPickerSample>
  </UIColorPicker>
</template>
