<script setup lang="ts">
import { WindowSplitterHandle } from '@sectile/vue/window-splitter'
import type { SliderPartProps, SliderSlotProps } from '@sectile/vue/slider'
import { defineRecipe } from '../shared/recipe-variants'

const splitterHandleRecipe = defineRecipe({
  slots: { root: {} },
  variants: { handle: { thumb: { root: { 'data-thumb': 'true' } } } },
})

defineProps<SliderPartProps & { thumb?: boolean }>()

defineSlots<{
  default?(state: SliderSlotProps): unknown
}>()
</script>

<template>
  <WindowSplitterHandle
    :as-child="asChild"
    v-bind="{ ...(as === undefined ? {} : { as }), ...splitterHandleRecipe({ handle: thumb ? 'thumb' : undefined }).root }"
  >
    <template v-if="$slots['default']" #default="state"><slot v-bind="state" /></template>
  </WindowSplitterHandle>
</template>
