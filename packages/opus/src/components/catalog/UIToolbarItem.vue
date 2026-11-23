<script setup lang="ts">
import { ToolbarItem, type ToolbarItemProps, type ToolbarItemSlotProps } from "@sectile/vue/toolbar";
import type { Component } from "vue";
import UIItemIcon from "../UIItemIcon.vue";

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<ToolbarItemProps & {
  label?: string;
  icon?: Component;
  pressed?: boolean;
}>(), { pressed: undefined });

defineSlots<{ default?(state: ToolbarItemSlotProps): unknown }>();
</script>

<template>
  <ToolbarItem
    v-bind="{
      ...$attrs,
      ...(props.label !== undefined ? { 'aria-label': props.label } : {}),
      ...(props.pressed !== undefined ? { 'aria-pressed': props.pressed } : {}),
    }"
    :value="props.value"
    :disabled="props.disabled"
    :as="props.as"
    :as-child="props.asChild"
    v-slot="state"
  >
    <template v-if="props.asChild"><slot v-bind="state" /></template>
    <template v-else>
      <UIItemIcon v-if="props.icon" :icon="props.icon" />
      <slot v-bind="state" />
    </template>
  </ToolbarItem>
</template>
