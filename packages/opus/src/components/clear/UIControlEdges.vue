<script setup lang="ts">
import { computed, useSlots, useTemplateRef } from 'vue'
import { useElementSize } from '../headless/element-size'
import type { ControlEdgeProps, ControlEdgeSlots } from '../shared/control-edge'
import { controlRecipe, type ControlSize } from '../shared/control.style'
import UIControlEdge from '../shared/UIControlEdge.vue'
import UIFieldClear from './UIFieldClear.vue'
import { useFieldClear } from './clearable'

// A control that is its own frame, such as the button of a Select, keeps its box and its popup keeps its anchor, so the
// parts at its ends lie over it and the control leaves them room. Without a part at an end only the control is drawn.
const { size, icon, trailingIcon, ownOpener } = defineProps<ControlEdgeProps & {
  size?: ControlSize | undefined
  /** The control draws the mark that opens it in itself, and what stands here ends in front of that mark. */
  ownOpener?: boolean
}>()
defineSlots<ControlEdgeSlots & {
  default(): unknown
  /** The mark that opens a control that cannot draw one, after everything else. */
  opener?(): unknown
}>()

const slots = useSlots()
const clearable = useFieldClear()?.enabled
const startElement = useTemplateRef<HTMLElement>('start')
const endElement = useTemplateRef<HTMLElement>('end')
// An icon and a button take one square each, which the styles count. Only the content of an application is measured.
const startSize = useElementSize(startElement, () => Boolean(slots['leading']))
const endSize = useElementSize(endElement, () => Boolean(slots['trailing']))
const pixels = (width: number) => width ? `${width}px` : undefined
const extents = computed(() => ({
  '--opus-control-edges-start-size': pixels(startSize.value.width),
  '--opus-control-edges-end-size': pixels(endSize.value.width),
}))
</script>

<template>
  <span
    v-if="clearable || icon || trailingIcon || $slots['leading'] || $slots['trailing'] || $slots['opener']"
    class="opus-control-edges"
    :class="{ 'opus-control-edges--own-opener': ownOpener }"
    v-bind="controlRecipe({ size }).root"
    :style="extents"
  >
    <!-- What a slot gives is an element of its own, so that it is measured from the start. -->
    <span v-if="icon || $slots['leading']" ref="start" :key="$slots['leading'] ? 'leading' : 'icon'" class="opus-control-edges__side opus-control-edges__side--start">
      <UIControlEdge side="start" :icon="icon"><slot name="leading" /></UIControlEdge>
    </span>
    <slot />
    <span
      v-if="clearable || trailingIcon || $slots['trailing'] || $slots['opener']"
      ref="end"
      :key="$slots['trailing'] ? 'trailing' : 'trailing-icon'"
      class="opus-control-edges__side opus-control-edges__side--end"
    >
      <UIControlEdge v-if="clearable" side="end"><UIFieldClear /></UIControlEdge>
      <UIControlEdge v-if="trailingIcon || $slots['trailing']" side="end" :icon="trailingIcon"><slot name="trailing" /></UIControlEdge>
      <UIControlEdge v-if="$slots['opener']" side="end"><slot name="opener" /></UIControlEdge>
    </span>
  </span>
  <slot v-else />
</template>
