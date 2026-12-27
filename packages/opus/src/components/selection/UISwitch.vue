<script setup lang="ts">
import { SwitchRoot, SwitchThumb, type SwitchSlotProps } from '@sectile/vue/switch'
import { mergeProps, useId, type Component } from 'vue'
import { provideRequiredMessage } from '../form/required-message'
import { definedProps, useInputState, type FormControlProps } from '../shared/control.attributes'
import UIItemIcon from '../shared/UIItemIcon.vue'
import { choiceRecipe, type ControlSize } from '../shared/control.style'

defineOptions({ inheritAttrs: false, __sectileFormLabelMode: 'labelledby' })

const {
  label,
  icon,
  description,
  variant = 'plain',
  size = 'md',
  modelValue = undefined,
  disabled = undefined,
  readonly = undefined,
  required = undefined,
  ...controlProps
} = defineProps<{
  label?: string
  icon?: Component
  description?: string
  variant?: 'plain' | 'outline' | 'card'
  size?: ControlSize
  modelValue?: boolean
  defaultValue?: boolean
  disabled?: boolean
  readonly?: boolean
  value?: string
} & FormControlProps>()

const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
defineSlots<{
  label?(state: SwitchSlotProps): unknown
  thumb?(state: SwitchSlotProps): unknown
}>()
const id = useId()
provideRequiredMessage(messages => messages.requiredCheck)
const state = useInputState({ get disabled() { return disabled }, get readonly() { return readonly }, get required() { return required } })
</script>

<template>
  <SwitchRoot
    v-bind="mergeProps(definedProps({
      ...$attrs,
      ...controlProps,
      disabled,
      readonly,
      required: state.required.value && state.editable.value,
      'aria-labelledby': $attrs['aria-labelledby'] ?? (label || $slots['label'] ? `${id}-label` : undefined),
      'aria-describedby': [$attrs['aria-describedby'], description && `${id}-description`].filter(Boolean).join(' ') || undefined,
    }), choiceRecipe({ control: 'switch', size, appearance: variant }).root, modelValue === undefined ? {} : { modelValue })"
    v-slot="state"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <UIItemIcon v-if="icon" :icon="icon" />
    <span v-if="label || $slots['label'] || description" class="opus-choice__copy">
      <span v-if="label || $slots['label']" :id="`${id}-label`" class="opus-choice__label"><slot name="label" v-bind="state">{{ label }}</slot></span>
      <span v-if="description" :id="`${id}-description`" class="opus-choice__description">
        {{ description }}
      </span>
    </span>
    <span class="opus-switch__track" aria-hidden="true">
      <SwitchThumb class="opus-switch__thumb"><slot name="thumb" v-bind="state" /></SwitchThumb>
    </span>
  </SwitchRoot>
</template>

<style scoped>
.opus-switch {
  /* The thumb, its padding and the border of the track. */
  --opus-choice-mark-size: calc(var(--opus-control-size-icon) - var(--opus-space-2xs) + 0.375rem + 2px);

  /* The track is a target of its own, and room beside it would move it off the start of its place. */
  min-inline-size: 0;
}

.opus-switch__track {
  --opus-switch-thumb-size: calc(var(--opus-control-size-icon) - var(--opus-space-2xs));
  --opus-switch-track-padding: 0.1875rem;
  --opus-switch-track-radius: var(--opus-radius-sm);
  --opus-switch-travel: var(--opus-control-size-icon);
  --opus-switch-fill: var(--opus-color-rail);
  /* More of the ink that the rail is made of, so that the track gets stronger under a pointer and not weaker. */
  --opus-switch-hover-fill: color-mix(in srgb, var(--opus-color-text) 6%, var(--opus-color-rail));
  --opus-switch-active-fill: color-mix(in srgb, var(--opus-color-text) 14%, var(--opus-color-rail));
  --opus-switch-checked-fill: var(--opus-color-accent);
  --opus-switch-thumb-fill: var(--opus-color-thumb);
  --opus-switch-checked-thumb-fill: var(--opus-color-on-accent);
  --opus-switch-checked-thumb-mark: var(--opus-color-accent);

  display: flex;
  flex: none;
  align-items: center;
  box-sizing: content-box;
  inline-size: calc(var(--opus-switch-thumb-size) + var(--opus-switch-travel));
  block-size: var(--opus-switch-thumb-size);
  margin-inline-start: auto;
  padding: var(--opus-switch-track-padding);
  border: 1px solid var(--opus-refused-line, var(--opus-color-border-strong));
  border-radius: var(--opus-switch-track-radius);
  background: var(--opus-switch-fill);
}

.opus-switch[data-variant="outline"] .opus-switch__track {
  --opus-switch-fill: var(--opus-color-raised);
  --opus-switch-hover-fill: var(--opus-color-raised-hover);
  --opus-switch-active-fill: var(--opus-color-raised-active);
  --opus-switch-checked-fill: var(--opus-color-raised);
  --opus-switch-thumb-fill: var(--opus-color-text-muted);
  --opus-switch-checked-thumb-fill: var(--opus-color-accent);
  --opus-switch-checked-thumb-mark: var(--opus-color-on-accent);
}

.opus-switch[data-variant="outline"] .opus-switch__thumb {
  box-shadow: none;
}

.opus-switch[aria-checked="true"] .opus-switch__track {
  border-color: var(--opus-refused-line, var(--opus-color-accent-line));
  background: var(--opus-switch-checked-fill);
}

/* Read-only keeps the thumb and gives up the fill of the track, as a checkbox does. */
.opus-switch[aria-readonly="true"]:not(:disabled) .opus-switch__track {
  --opus-switch-checked-fill: var(--opus-input-state-surface);
  --opus-switch-thumb-fill: var(--opus-color-text-muted);
  --opus-switch-checked-thumb-fill: var(--opus-color-accent);
  --opus-switch-checked-thumb-mark: var(--opus-color-on-accent);

  background: var(--opus-input-state-surface);
}

@media (hover: hover) {
  .opus-switch:enabled:not(:--opus-feedback-suppressed):hover .opus-switch__track {
    background: var(--opus-switch-hover-fill);
  }
}

.opus-switch:enabled:not(:--opus-feedback-suppressed):active .opus-switch__track {
  background: var(--opus-switch-active-fill);
}

.opus-switch__thumb {
  position: relative;
  inset-inline-start: 0;
  display: grid;
  flex: none;
  place-items: center;
  inline-size: var(--opus-switch-thumb-size);
  block-size: var(--opus-switch-thumb-size);
  border-radius: max(0px, calc(var(--opus-switch-track-radius) - var(--opus-switch-track-padding) - 1px));
  background: var(--opus-switch-thumb-fill);
  box-shadow: 0 1px 2px color-mix(in srgb, var(--opus-color-text) 24%, transparent);
  /* An own transition replaces the base one, so it lists the feedback properties again. */
  transition:
    inset-inline-start var(--opus-motion-standard) var(--opus-ease-spring),
    var(--opus-transition-feedback);
}

.opus-switch[aria-checked="true"] .opus-switch__thumb {
  background: var(--opus-switch-checked-thumb-fill);
  color: var(--opus-switch-checked-thumb-mark);
  inset-inline-start: var(--opus-switch-travel);
}

.opus-switch__thumb :deep(svg) {
  inline-size: 75%;
  block-size: 75%;
}

@media (forced-colors: active) {
  .opus-switch__thumb,
  .opus-switch[aria-checked="true"] .opus-switch__thumb {
    forced-color-adjust: none;
    background: CanvasText;
    color: Canvas;
    box-shadow: none;
  }
}
</style>
