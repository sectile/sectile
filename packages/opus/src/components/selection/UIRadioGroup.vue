<script setup lang="ts">
import { RadioGroupItem, RadioGroupRoot, type RadioGroupItemSlotProps } from '@sectile/vue/radio-group'
import { computed, useId } from 'vue'
import { provideRequiredMessage } from '../form/required-message'
import { definedProps, innerAttrs, useInputState, type FormControlProps } from '../shared/control.attributes'
import { useSelectionOptions, type SelectionOption } from './selection-options'
import UIItemIcon from '../shared/UIItemIcon.vue'
import { choiceRecipe, controlRecipe, type ControlSize } from '../shared/control.style'
import { UISelectionThumb } from './selection-thumb'

export interface RadioGroupOption extends SelectionOption {}

defineOptions({ inheritAttrs: false, __sectileFormLabelMode: 'labelledby' })

const {
  label,
  options,
  size,
  variant = 'plain',
  orientation,
  disabled = undefined,
  readonly = undefined,
  required = undefined,
  ...controlProps
} = defineProps<FormControlProps & {
  label?: string
  options: readonly RadioGroupOption[]
  size?: ControlSize
  /** `segmented` puts a few short choices side by side in one frame, without their descriptions. */
  variant?: 'plain' | 'card' | 'segmented'
  /** Segments stand side by side, and other choices under each other. */
  orientation?: 'horizontal' | 'vertical'
  modelValue?: string | null
  defaultValue?: string | null
  disabled?: boolean
  readonly?: boolean
}>()

const emit = defineEmits<{ 'update:modelValue': [value: string | null] }>()
defineSlots<{
  label?(): unknown
  'option-label'?(state: RadioGroupItemSlotProps & { option: RadioGroupOption }): unknown
}>()
const id = useId()
provideRequiredMessage(messages => messages.requiredChoice)
const recipe = computed(() => choiceRecipe({ appearance: variant === 'card' ? 'card' : 'plain', size }))
const state = useInputState({ get disabled() { return disabled }, get readonly() { return readonly }, get required() { return required } })
const { values, disabledValues } = useSelectionOptions(() => options)
</script>

<template>
  <div class="opus-radio-group" :class="$attrs.class" :style="$attrs.style">
    <span v-if="label || $slots['label']" :id="`${id}-label`" class="opus-radio-group__label"><slot name="label">{{ label }}</slot></span>
    <RadioGroupRoot
      v-bind="definedProps({
        ...innerAttrs($attrs),
        ...controlProps,
        disabled,
        readonly,
        required: state.required.value && state.editable.value,
        'aria-labelledby': $attrs['aria-labelledby'] ?? (label || $slots['label'] ? `${id}-label` : undefined),
        ...(variant === 'segmented' ? controlRecipe({ size }).root : {}),
      })"
      :class="variant === 'segmented' ? 'opus-segmented' : 'opus-radio-group__options'"
      :items="values"
      :disabled-items="disabledValues"
      :orientation="orientation ?? (variant === 'segmented' ? 'horizontal' : 'vertical')"
      @update:model-value="emit('update:modelValue', $event)"
      v-slot="{ value }"
    >
      <template v-if="variant === 'segmented'">
        <RadioGroupItem v-for="option in options" :key="option.value" :value="option.value" :data-opus-segment="option.value" v-slot="state">
          <span class="opus-segmented-label">
            <UIItemIcon v-if="option.icon" :icon="option.icon" />
            <span><slot name="option-label" v-bind="state" :option="option">{{ option.label }}</slot></span>
          </span>
        </RadioGroupItem>
        <!-- The thumb draws the labels again to color them as it passes, which it cannot do for content of the application. -->
        <UISelectionThumb v-if="!$slots['option-label']" :items="options" :value="value" />
      </template>
      <template v-else>
        <RadioGroupItem
          v-for="(option, index) in options"
          :key="option.value"
          v-bind="recipe.root"
          :value="option.value"
          :aria-labelledby="`${id}-${index}-label`"
          :aria-describedby="option.description ? `${id}-${index}-description` : undefined"
          v-slot="state"
        >
          <span class="opus-radio-group__ring" aria-hidden="true">
            <span v-bind="recipe.mark" class="opus-radio-group__dot" />
          </span>
          <UIItemIcon v-if="option.icon" :icon="option.icon" />
          <span class="opus-choice__copy">
            <span :id="`${id}-${index}-label`" class="opus-choice__label">
              <slot name="option-label" v-bind="state" :option="option">{{ option.label }}</slot>
            </span>
            <span
              v-if="option.description"
              :id="`${id}-${index}-description`"
              class="opus-choice__description"
            >{{ option.description }}</span>
          </span>
        </RadioGroupItem>
      </template>
    </RadioGroupRoot>
  </div>
</template>

<style scoped>
.opus-radio-group {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--opus-space-sm);
  min-inline-size: 0;
}

.opus-radio-group__label {
  font-size: var(--opus-font-size-body);
  font-weight: var(--opus-font-weight-medium);
  overflow-wrap: anywhere;
}

.opus-radio-group :deep(.opus-radio-group__options) {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--opus-space-2xs);
  min-inline-size: 0;

  &:has(> .opus-choice[data-variant="card"]) { gap: var(--opus-space-sm); }
}

.opus-radio-group :deep(.opus-radio-group__options[aria-orientation="horizontal"]) {
  flex-flow: row wrap;
  column-gap: var(--opus-space-lg);

  &:has(> .opus-choice[data-variant="card"]) { column-gap: var(--opus-space-sm); }
}

.opus-radio-group :deep(.opus-radio-group__options[aria-orientation="horizontal"] > .opus-choice[data-variant="card"]) {
  flex: 1 1 12rem;
  align-self: stretch;
}

.opus-radio-group__ring {
  --opus-radio-ring-color: var(--opus-color-border-strong);
  --opus-radio-dot-color: var(--opus-color-accent-line);
  --opus-choice-box-size: calc(var(--opus-control-size-icon) + 0.125rem);

  display: grid;
  place-items: center;
  flex: none;
  box-sizing: border-box;
  inline-size: var(--opus-choice-box-size);
  block-size: var(--opus-choice-box-size);
  border: var(--opus-frame-border-width) solid var(--opus-refused-line, var(--opus-choice-mark-line, var(--opus-radio-ring-color)));
  border-radius: 50%;
  background-color: var(--opus-choice-mark-fill, var(--opus-color-raised));
}

.opus-radio-group__dot {
  inline-size: calc(var(--opus-choice-box-size) / 2);
  block-size: calc(var(--opus-choice-box-size) / 2);
  border-radius: 50%;
  background-color: var(--opus-radio-dot-color);
}

.opus-choice[aria-checked="true"] .opus-radio-group__ring {
  border-color: var(--opus-refused-line, var(--opus-choice-mark-line, var(--opus-radio-dot-color)));
}

.opus-choice[aria-checked="true"] .opus-radio-group__dot {
  opacity: 1;
  scale: 1;
}

@media (forced-colors: active) {
  .opus-radio-group__ring {
    --opus-radio-ring-color: ButtonText;
    --opus-radio-dot-color: Highlight;

    forced-color-adjust: none;
    background-color: Canvas;
  }
}
</style>
