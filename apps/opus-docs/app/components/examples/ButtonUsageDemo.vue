<script setup lang="ts">
import type { Component, StyleValue } from "vue";

const { label = "저장", options } = defineProps<{
  label?: string;
  options?: {
    variant?: "solid" | "soft" | "outline" | "ghost";
    size?: "sm" | "md" | "lg";
    style?: StyleValue;
    loading?: boolean;
    disabled?: boolean;
    icon?: Component;
    trailingIcon?: Component;
  };
}>();
</script>

<template>
  <UIButton v-bind="options">{{ label }}</UIButton>
</template>
