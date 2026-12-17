<script setup lang="ts">
import { ref } from 'vue'

const selectedColor = ref('#4168be')
</script>

<template>
  <UIColorPicker label="강조 색상" v-model="selectedColor">
    <UIColorPickerSample>
      <UIColorPickerNativeInput aria-label="강조 색상 선택" />
      <UIColorPickerValueText />
    </UIColorPickerSample>
  </UIColorPicker>
</template>
