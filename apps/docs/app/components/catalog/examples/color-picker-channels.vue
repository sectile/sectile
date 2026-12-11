<script setup lang="ts">
import { ref } from 'vue'

const selectedColor = ref('#4168be')
</script>

<template>
  <UIColorPicker v-model="selectedColor" label="강조 색상">
    <span class="opus-field-label">색상 채널</span>
    <div class="opus-color-channels">
      <label class="opus-color-channel"><span>R</span><UIColorPickerCoordinateInput format="rgb" coordinate="red" aria-label="빨강" /></label>
      <label class="opus-color-channel"><span>G</span><UIColorPickerCoordinateInput format="rgb" coordinate="green" aria-label="초록" /></label>
      <label class="opus-color-channel"><span>B</span><UIColorPickerCoordinateInput format="rgb" coordinate="blue" aria-label="파랑" /></label>
    </div>
    <div class="opus-color-sample"><UIColorPickerSwatch role="img" /><UIColorPickerValueText /></div>
  </UIColorPicker>
</template>
