<script setup lang="ts">
import type { Component, VNodeChild } from "vue";
import UIToggleButton from "../button/UIToggleButton.vue";
import UIOverflowText from "../overflow-text/UIOverflowText.vue";

const pressed = defineModel<boolean>();
defineProps<{ label: string; icon?: Component; disabled?: boolean }>();
defineSlots<{ default?(): VNodeChild }>();
</script>

<template>
  <UIToggleButton v-model="pressed" size="sm" variant="ghost" layout="status-bar"
    :label="label" :icon="icon" :disabled="disabled">
    <UIOverflowText v-if="$slots.default || !icon" trigger="parent"><slot>{{ label }}</slot></UIOverflowText>
  </UIToggleButton>
</template>
