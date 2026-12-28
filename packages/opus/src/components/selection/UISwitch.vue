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
  /* The track is as high as a button of its size, and in a card as high as a button in a frame. */
  --opus-switch-height: var(--opus-control-size-height);
  --opus-switch-radius: var(--opus-control-size-radius);
  /* The line of the label. The track reaches past it into the padding, so it does not make the row higher. */
  --opus-choice-mark-size: calc(1.5 * var(--opus-control-size-font));

  /* The track is a target of its own, and room beside it would move it off the start of its place. */
  min-inline-size: 0;
}

.opus-switch[data-variant="card"] {
  --opus-switch-height: var(--opus-inset-size);
  --opus-switch-radius: var(--opus-radius-sm);
}

.opus-switch__track {
  --opus-control-size-height: var(--opus-switch-height);
  --opus-control-size-radius: var(--opus-switch-radius);
  /* The thumb tells the state on both fills, so the track draws no line. */
  --opus-switch-line: transparent;
  --opus-switch-fill: var(--opus-color-rail-off);
  /* More of the ink that the rail is made of, so that the track gets stronger under a pointer and not weaker. */
  --opus-switch-hover-fill: color-mix(in srgb, var(--opus-color-text) 8%, var(--opus-color-rail-off));
  --opus-switch-active-fill: color-mix(in srgb, var(--opus-color-text) 18%, var(--opus-color-rail-off));
  --opus-switch-checked-fill: var(--opus-color-accent);
  --opus-switch-thumb-fill: var(--opus-color-thumb);
  --opus-switch-checked-thumb-fill: var(--opus-color-on-accent);
  --opus-switch-checked-thumb-mark: var(--opus-color-accent);

  display: flex;
  flex: none;
  align-items: center;
  box-sizing: border-box;
  /* Room for two thumbs side by side. */
  inline-size: calc(2 * (var(--opus-inset-size) + var(--opus-inset-distance)));
  block-size: var(--opus-switch-height);
  margin-block: calc((var(--opus-choice-mark-size) - var(--opus-switch-height)) / 2);
  margin-inline-start: auto;
  padding: var(--opus-control-size-inset);
  border: var(--opus-frame-border-width) solid var(--opus-refused-line, var(--opus-switch-line));
  border-radius: var(--opus-switch-radius);
  background: var(--opus-switch-fill);
}

@media (prefers-contrast: more) {
  .opus-switch__track { --opus-switch-line: var(--opus-color-border-strong); }
}

/* The inset of the card stands around the track too. */
.opus-switch[data-variant="card"] .opus-switch__track {
  --opus-control-size-inset: min(var(--opus-frame-padding), var(--opus-space-2xs));

  margin-block: 0;
}

.opus-switch[data-variant="outline"] .opus-switch__track {
  --opus-switch-line: var(--opus-color-border);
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
  background: var(--opus-switch-checked-fill);
}

/* Read-only keeps the thumb and gives up the fill of the track, as a checkbox does. */
.opus-switch[aria-readonly="true"]:not(:disabled) .opus-switch__track {
  --opus-switch-line: var(--opus-color-border);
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
  inline-size: var(--opus-inset-size);
  block-size: var(--opus-inset-size);
  border-radius: var(--opus-inset-radius);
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
  inset-inline-start: var(--opus-inset-size);
}

.opus-switch__thumb :deep(svg) {
  inline-size: min(75%, var(--opus-control-size-icon));
  block-size: min(75%, var(--opus-control-size-icon));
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
