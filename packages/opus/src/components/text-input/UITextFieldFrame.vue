<script setup lang="ts">
import type { Component } from 'vue'
import UIClearButton from '../clear/UIClearButton.vue'
import { inputStateAttrs } from '../shared/control.attributes'
import { fieldRecipe, type ControlSize } from '../shared/control.style'
import UIItemIcon from '../shared/UIItemIcon.vue'

// The frame of every text field that carries a leading icon, a clear button or a trailing control.
// It holds presentation only: the field inside decides the value, and the owner reacts to `clear`.
const { size, variant, icon, prefix, disabled, readonly, clearable, canClear, clearLabel } = defineProps<{
  /** Fixed left-to-right text drawn before the value, such as the scheme of a URL field. */
  prefix?: string | undefined
  size: ControlSize
  variant: 'outline' | 'soft'
  icon?: Component | undefined
  disabled: boolean
  readonly: boolean
  clearable?: boolean | undefined
  canClear?: boolean | undefined
  clearLabel?: string | undefined
}>()
const emit = defineEmits<{ clear: [] }>()
defineSlots<{
  leading?(): unknown
  default(): unknown
  trailing?(): unknown
}>()

function focusFromFrame(event: MouseEvent) {
  if (disabled || event.defaultPrevented) return

  for (const target of event.composedPath()) {
    if (target === event.currentTarget) break
    if (target instanceof Element && target.matches(
      "input, textarea, select, button, a[href], label, summary, audio[controls], video[controls], [tabindex], [contenteditable]:not([contenteditable='false']), [role='button'], [role='link']",
    )) return
  }

  if (event.currentTarget instanceof Element) event.currentTarget.querySelector<HTMLElement>('input:not([type="hidden"]), textarea')?.focus()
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
    <div v-if="icon || $slots['leading']" class="opus-input__slot opus-input__slot--leading">
      <slot name="leading"><UIItemIcon :icon="icon" /></slot>
    </div>
    <span v-if="prefix !== undefined" class="opus-input__prefix" aria-hidden="true">{{ prefix }}</span>
    <slot />
    <UIClearButton v-if="clearable" :visible="canClear" :label="clearLabel" @click="emit('clear')" />
    <div v-if="$slots['trailing']" class="opus-input__slot opus-input__slot--trailing"><slot name="trailing" /></div>
  </div>
</template>

<style scoped>
.opus-input {
  inline-size: 100%;
}

.opus-input--with-slots {
  display: flex;
  align-items: center;
  gap: var(--opus-space-sm);
  padding-block: var(--opus-frame-padding);
}

.opus-input--with-slots:has(> textarea) {
  align-items: flex-start;
}

.opus-input--with-slots:is([data-size="xs"], [data-size="sm"]) {
  padding-inline: var(--opus-space-sm);
}

.opus-input--with-slots:has(> .opus-input__slot--leading > :is(button, .opus-button)) {
  padding-inline-start: var(--opus-frame-padding);
}

.opus-input--with-slots:has(> .opus-input__slot--trailing > :is(button, .opus-button)) {
  padding-inline-end: var(--opus-frame-padding);
}

.opus-input--with-slots:has(> .opus-clear-button):not(:has(> .opus-input__slot--trailing)) {
  padding-inline-end: var(--opus-frame-padding);
}

.opus-input__slot {
  display: inline-flex;
  align-items: center;
  min-inline-size: 0;
  color: var(--opus-color-text-muted);
  overflow-wrap: anywhere;
}

.opus-input__prefix {
  flex: none;
  padding-inline-end: var(--opus-space-sm);
  border-inline-end: 1px solid var(--opus-color-border);
  color: var(--opus-color-text-muted);
  white-space: nowrap;
  user-select: none;
}
</style>
