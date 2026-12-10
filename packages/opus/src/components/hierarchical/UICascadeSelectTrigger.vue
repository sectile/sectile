<script setup lang="ts">
import { CascadeSelectTrigger } from '@sectile/vue/cascade-select'
import type { MenuPartProps } from '@sectile/vue/menu'
import { mergeProps } from 'vue'
import { fieldRecipe, type ControlSize } from '../shared/control.style'
import UIControlClearFrame from '../clear/UIControlClearFrame.vue'
import UIPopupTriggerContent from '../overlay/UIPopupTriggerContent.vue'

defineOptions({ inheritAttrs: false })
const { as, asChild, size = 'md', variant = 'outline' } = defineProps<MenuPartProps & {
  size?: ControlSize | undefined
  variant?: 'outline' | 'soft'
}>()
</script>

<template>
  <UIControlClearFrame :indicator="!asChild" :size="size" :active="!asChild">
    <CascadeSelectTrigger
      v-bind="{ ...(asChild ? $attrs : mergeProps($attrs, fieldRecipe({ layout: 'popup', size, appearance: variant }).root)), ...(as === undefined ? {} : { as }) }"
      v-slot="state"
      :as-child="asChild"
    >
      <slot v-if="asChild" v-bind="state" />
      <UIPopupTriggerContent v-else :hide-indicator="state.readonly">
        <template v-if="$slots['leading']" #leading><slot name="leading" /></template>
        <slot v-bind="state" />
        <template v-if="$slots['trailing']" #trailing><slot name="trailing" /></template>
      </UIPopupTriggerContent>
    </CascadeSelectTrigger>
  </UIControlClearFrame>
</template>
