<script setup lang="ts">
import { MenuButtonTrigger, type MenuPartProps, type MenuRootSlotProps } from '@sectile/vue/menu'
import { mergeProps, type Component } from 'vue'
import { fieldRecipe, type ControlSize } from '../shared/control.style'
import UIItemIcon from '../shared/UIItemIcon.vue'
import UIPopupTriggerContent from '../overlay/UIPopupTriggerContent.vue'
import UISpinner from '../progress/UISpinner.vue'

defineOptions({ inheritAttrs: false })
const { as, asChild, size = 'md', variant = 'outline' } = defineProps<MenuPartProps & {
  size?: ControlSize
  variant?: 'outline' | 'soft'
  icon?: Component
  loading?: boolean
}>()
defineSlots<{
  default?(state: MenuRootSlotProps): unknown
  leading?(): unknown
  trailing?(): unknown
}>()
</script>

<template>
  <MenuButtonTrigger
    v-bind="{ ...(asChild ? $attrs : mergeProps($attrs, fieldRecipe({ layout: 'popup', size, appearance: variant }).root, { 'aria-busy': loading || undefined })), ...(as === undefined ? {} : { as }) }"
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
