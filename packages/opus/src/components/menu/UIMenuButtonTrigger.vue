<script setup lang="ts">
import { MenuButtonTrigger, type MenuPartProps, type MenuRootSlotProps } from '@sectile/vue/menu'
import { mergeProps, type Component } from 'vue'
import { fieldRecipe, type ControlSize } from '../shared/control.style'
import UIItemIcon from '../shared/UIItemIcon.vue'
import UIPopupTriggerContent from '../overlay/UIPopupTriggerContent.vue'
import UISpinner from '../progress/UISpinner.vue'
import { useMenuSize } from './menu.context'

defineOptions({ inheritAttrs: false })
const { as, asChild, size, variant = 'outline' } = defineProps<MenuPartProps & {
  /** The size of the button alone. Without it the button takes the size of its menu, or `md`. */
  size?: ControlSize | undefined
  variant?: 'outline' | 'soft'
  icon?: Component
  loading?: boolean
}>()
defineSlots<{
  default?(state: MenuRootSlotProps): unknown
  leading?(): unknown
  trailing?(): unknown
}>()
const menuSize = useMenuSize()
</script>

<template>
  <MenuButtonTrigger
    v-bind="{ ...(asChild ? $attrs : mergeProps($attrs, fieldRecipe({ layout: 'popup', size: size ?? menuSize() ?? 'md', appearance: variant }).root, { 'aria-busy': loading || undefined })), ...(as === undefined ? {} : { as }) }"
    v-slot="state"
    :as-child="asChild"
  >
    <slot v-if="asChild" v-bind="state" />
    <UIPopupTriggerContent v-else>
      <template v-if="icon || $slots['leading']" #leading>
        <slot name="leading"><UIItemIcon :icon="icon!" /></slot>
      </template>
      <slot v-bind="state" />
      <template v-if="$slots['trailing'] || loading" #trailing>
        <UISpinner v-if="loading" aria-hidden="true" />
        <slot v-else name="trailing" />
      </template>
    </UIPopupTriggerContent>
  </MenuButtonTrigger>
</template>
