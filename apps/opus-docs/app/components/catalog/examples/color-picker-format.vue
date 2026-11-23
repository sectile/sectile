<script setup lang="ts">
import { UIColorPickerSwatch, UIColorPicker, UIColorPickerFormatTrigger, UIColorPickerTextInput } from "@connextable/ui";
import { ref } from "vue";

const selectedColor = ref("#4168be");
</script>

<template>
  <UIColorPicker label="강조 색상" v-model="selectedColor" v-slot="{ format }">
    <div class="ui-color-format-controls">
      <UIColorPickerFormatTrigger format="hex">HEX</UIColorPickerFormatTrigger>
      <UIColorPickerFormatTrigger format="hsv">HSV</UIColorPickerFormatTrigger>
    </div>
    <div class="ui-color-sample">
      <UIColorPickerSwatch />
      <UIColorPickerTextInput aria-label="색상 값" :placeholder="format === 'hsv' ? '예: hsv(221 66% 75%)' : '예: #4168be'" />
    </div>
  </UIColorPicker>
</template>

<style scoped>
.ui-color-format-controls { display: flex; gap: var(--ui-space-xs); }
</style>
