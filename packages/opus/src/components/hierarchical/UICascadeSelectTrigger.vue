<script setup lang="ts">
import { CascadeSelectTrigger } from '@sectile/vue/cascade-select'
import { mergeProps } from 'vue'
import type { ControlEdgeProps, ControlEdgeSlots } from '../shared/control-edge'
import { fieldRecipe, type ControlSize } from '../shared/control.style'
import UIPopupTriggerContent from '../overlay/UIPopupTriggerContent.vue'
import UIControlEdges from '../clear/UIControlEdges.vue'

defineOptions({ inheritAttrs: false })
const { icon, trailingIcon, size = 'md', variant = 'outline' } = defineProps<ControlEdgeProps & {
  size?: ControlSize | undefined
  variant?: 'outline' | 'soft'
}>()
defineSlots<ControlEdgeSlots & { default(): unknown }>()
</script>

<template>
  <UIControlEdges own-opener :size="size" :icon="icon" :trailing-icon="trailingIcon">
    <template v-if="$slots['leading']" #leading><slot name="leading" /></template>
    <CascadeSelectTrigger v-slot="state" v-bind="mergeProps($attrs, fieldRecipe({ layout: 'popup', size, appearance: variant }).root)">
      <UIPopupTriggerContent :hide-indicator="state.readonly"><slot /></UIPopupTriggerContent>
    </CascadeSelectTrigger>
    <template v-if="$slots['trailing']" #trailing><slot name="trailing" /></template>
  </UIControlEdges>
</template>
