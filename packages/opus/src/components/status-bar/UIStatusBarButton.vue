<script setup lang="ts">
import type { VNodeChild } from "vue";
import UIButton, { type UIButtonProps } from "../button/UIButton.vue";
import UIOverflowText from "../overflow-text/UIOverflowText.vue";

const props = defineProps<Pick<UIButtonProps, "icon" | "disabled" | "action"> & { label: string }>();
const emit = defineEmits<{ click: [event: MouseEvent] }>();
defineSlots<{ default?(): VNodeChild }>();
</script>

<template>
  <UIButton v-bind="props" size="sm" variant="ghost" layout="status-bar" @click="emit('click', $event)">
    <UIOverflowText v-if="$slots.default || !icon" trigger="parent"><slot>{{ label }}</slot></UIOverflowText>
  </UIButton>
</template>
