<script setup lang="ts">
import { MenuButtonTrigger, type MenuPartProps, type MenuRootSlotProps } from "@sectile/vue/menu";
import { mergeProps, type Component } from "vue";
import { fieldRecipe } from "../control-recipes";
import UIItemIcon from "../UIItemIcon.vue";
import UIPopupTriggerContent from "./UIPopupTriggerContent.vue";

defineOptions({ inheritAttrs: false });
const { as, asChild, size = "md", variant = "outline" } = defineProps<MenuPartProps & {
  size?: "sm" | "md" | "lg";
  variant?: "outline" | "soft";
  icon?: Component;
}>();
defineSlots<{
  default?(state: MenuRootSlotProps): unknown;
  leading?(): unknown;
  trailing?(): unknown;
}>();
</script>

<template>
  <MenuButtonTrigger
    v-bind="asChild ? $attrs : mergeProps($attrs, fieldRecipe({ layout: 'popup', size, appearance: variant }).root)"
    v-slot="state"
    :as="as"
    :as-child="asChild"
  >
    <slot v-if="asChild" v-bind="state" />
    <UIPopupTriggerContent v-else>
      <template v-if="icon || $slots.leading" #leading>
        <slot name="leading"><UIItemIcon :icon="icon" /></slot>
      </template>
      <slot v-bind="state" />
      <template v-if="$slots.trailing" #trailing><slot name="trailing" /></template>
    </UIPopupTriggerContent>
  </MenuButtonTrigger>
</template>
