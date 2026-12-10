<script setup lang="ts">
import { ToolbarItem, type ToolbarItemProps, type ToolbarItemSlotProps } from '@sectile/vue/toolbar'
import { useTemplateRef, type Component, type ComponentPublicInstance } from 'vue'
import { interactionStyleAttributes } from '../../styles/interaction.state'
import UIItemIcon from '../shared/UIItemIcon.vue'
import UISpinner from '../progress/UISpinner.vue'
import { controlRecipe, type ControlSize } from '../shared/control.style'
import { actionElement, useCollectionActionItem } from './collection-actions'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<ToolbarItemProps & {
  label?: string
  icon?: Component
  pressed?: boolean | undefined
  size?: ControlSize
}>(), { pressed: undefined })

defineSlots<{ default?(state: ToolbarItemSlotProps): unknown }>()
const element = useTemplateRef<ComponentPublicInstance>('element')
const action = useCollectionActionItem(() => props.value, () => actionElement(element.value), () => false, () => !props.asChild)
</script>

<template>
  <ToolbarItem
    ref="element"
    v-bind="{
      ...$attrs,
      ...(!props.asChild && props.size && controlRecipe({ size: props.size }).root),
      ...(props.as !== undefined ? { as: props.as } : {}),
      ...(props.label !== undefined ? { 'aria-label': props.label } : {}),
      ...(props.pressed !== undefined ? { 'aria-pressed': props.pressed } : {}),
      ...(action?.pending.value ? { 'aria-busy': true } : {}),
      ...interactionStyleAttributes({ selected: props.pressed ?? false, pending: action?.pending.value ?? false }),
    }"
    :value="props.value"
    :disabled="props.disabled || action?.canInvoke.value === false"
    :as-child="props.asChild"
    v-slot="state"
  >
    <template v-if="props.asChild"><slot v-bind="state" /></template>
    <template v-else>
      <UISpinner v-if="action?.pending.value" />
      <UIItemIcon v-else-if="props.icon" :icon="props.icon" />
      <slot v-bind="state" />
    </template>
  </ToolbarItem>
</template>
