<script setup lang="ts">
import { ref } from 'vue'

const selectedColor = ref('#4168be')
</script>

<template>
  <UIColorPicker v-model="selectedColor" label="강조 색상">
    <span class="channels-label">색상 채널</span>
    <UIColorPickerChannels>
      <UIColorPickerChannel label="R"><UIColorPickerCoordinateInput format="rgb" coordinate="red" aria-label="빨강" /></UIColorPickerChannel>
      <UIColorPickerChannel label="G"><UIColorPickerCoordinateInput format="rgb" coordinate="green" aria-label="초록" /></UIColorPickerChannel>
      <UIColorPickerChannel label="B"><UIColorPickerCoordinateInput format="rgb" coordinate="blue" aria-label="파랑" /></UIColorPickerChannel>
    </UIColorPickerChannels>
    <UIColorPickerSample><UIColorPickerSwatch role="img" /><UIColorPickerValueText /></UIColorPickerSample>
  </UIColorPicker>
</template>

<style scoped>
.channels-label {
  color: var(--opus-color-text);
  font-size: var(--opus-font-size-body-sm);
  font-weight: 600;
}
</style>
