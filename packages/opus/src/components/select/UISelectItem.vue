<script setup lang="ts">
import { Check } from "@lucide/vue";
import { SelectItem, SelectItemIndicator, SelectItemText } from "@sectile/vue/select";
import { useId, type Component } from "vue";
import UIItemIcon from "../UIItemIcon.vue";
import { roleAttributes } from "../../style/style-roles";

defineProps<{ value: string; label: string; description?: string; disabled?: boolean; icon?: Component }>();
defineSlots<{ leading?(): unknown }>();
const id = useId();
</script>

<template>
  <SelectItem
    v-bind="roleAttributes('choice-row', 'root')"
    :value="value"
    :disabled="disabled"
    :aria-label="label"
    :aria-describedby="description ? id : undefined"
  >
    <span v-if="icon || $slots.leading" v-bind="roleAttributes('choice-row', 'leading')" aria-hidden="true">
      <slot name="leading"><UIItemIcon v-if="icon" :icon="icon" /></slot>
    </span>
    <span v-bind="roleAttributes('choice-row', 'copy')">
      <SelectItemText v-bind="roleAttributes('choice-row', 'label')">{{ label }}</SelectItemText>
      <span v-if="description" :id="id" v-bind="roleAttributes('choice-row', 'description')">{{ description }}</span>
    </span>
    <SelectItemIndicator v-bind="roleAttributes('choice-row', 'indicator')" force-present>
      <Check aria-hidden="true" />
    </SelectItemIndicator>
  </SelectItem>
</template>

