<script setup lang="ts">
import UIClearButton from '../clear/UIClearButton.vue'
import type { ControlEdgeProps, ControlEdgeSlots } from '../shared/control-edge'
import { inputStateAttrs } from '../shared/control.attributes'
import { fieldRecipe, type ControlSize } from '../shared/control.style'
import UIControlEdge from '../shared/UIControlEdge.vue'
import { textElementIn } from './text-field.composition'

// The frame of every text field that has a part at an end.
// It holds presentation only: the field inside decides the value, and the owner reacts to `clear`.
const { size, variant, icon, trailingIcon, prefix, disabled, readonly, clearable, canClear, clearLabel } = defineProps<ControlEdgeProps & {
  /** Fixed left-to-right text drawn before the value, such as the scheme of a URL field. */
  prefix?: string | undefined
  size: ControlSize
  variant: 'outline' | 'soft'
  disabled: boolean
  readonly: boolean
  clearable?: boolean | undefined
  canClear?: boolean | undefined
  clearLabel?: string | undefined
}>()
const emit = defineEmits<{ clear: [] }>()
defineSlots<ControlEdgeSlots & {
  default(): unknown
  /** A button of the field itself, after everything else. */
  action?(): unknown
}>()

function focusFromFrame(event: MouseEvent) {
  if (disabled || event.defaultPrevented) return

  for (const target of event.composedPath()) {
    if (target === event.currentTarget) break
    if (target instanceof Element && target.matches(
      "input, textarea, select, button, a[href], label, summary, audio[controls], video[controls], [tabindex], [contenteditable]:not([contenteditable='false']), [role='button'], [role='link']",
    )) return
  }

  textElementIn(event.currentTarget)?.focus()
}
</script>

<template>
  <div
    v-bind="{ ...inputStateAttrs(disabled, readonly), ...fieldRecipe({
      layout: 'inset', size, appearance: variant, clear: clearable ? 'enabled' : undefined,
    }).root }"
    :dir="prefix === undefined ? undefined : 'ltr'"
    @click="focusFromFrame"
  >
    <UIControlEdge v-if="icon || $slots['leading']" side="start" :icon="icon"><slot name="leading" /></UIControlEdge>
    <span v-if="prefix !== undefined" class="opus-input__prefix" aria-hidden="true">{{ prefix }}</span>
    <slot />
    <UIControlEdge v-if="clearable" side="end"><UIClearButton :visible="canClear" :label="clearLabel" @click="emit('clear')" /></UIControlEdge>
    <UIControlEdge v-if="trailingIcon || $slots['trailing']" side="end" :icon="trailingIcon"><slot name="trailing" /></UIControlEdge>
    <UIControlEdge v-if="$slots['action']" side="end"><slot name="action" /></UIControlEdge>
  </div>
</template>

<style scoped>
.opus-input {
  inline-size: 100%;
}

.opus-input--with-slots {
  display: flex;
  align-items: center;
  padding-block: var(--opus-control-size-inset);
}

/* The first line of a longer text stands beside the parts at the ends, which stay at the top. */
.opus-input--with-slots:has(> textarea) {
  --opus-field-inner-padding: max(0px, calc(var(--opus-control-size-padding-block) - var(--opus-control-size-inset))) 0;

  align-items: flex-start;

  > .opus-control-edge { min-block-size: var(--opus-inset-size); }
}

.opus-input__prefix {
  flex: none;
  margin-inline-end: var(--opus-space-sm);
  padding-inline-end: var(--opus-space-sm);
  border-inline-end: 1px solid var(--opus-color-border);
  color: var(--opus-color-text-muted);
  white-space: nowrap;
  user-select: none;
}
</style>
