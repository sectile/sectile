<script setup lang="ts">
import { RadioGroupItem, RadioGroupRoot, type RadioGroupItemSlotProps } from '@sectile/vue/radio-group'
import { computed, useId } from 'vue'
import { provideRequiredMessage } from '../form/required-message'
import { definedProps, useInputState, type FormControlProps } from '../shared/control.attributes'
import { useSelectionOptions, type SelectionOption } from './selection-options'
import UIItemIcon from '../shared/UIItemIcon.vue'
import { choiceRecipe, type ControlSize } from '../shared/control.style'

export interface RadioGroupOption extends SelectionOption {}

defineOptions({ inheritAttrs: false, __sectileFormLabelMode: 'labelledby' })

const {
  label,
  options,
  size,
  variant = 'plain',
  orientation = 'vertical',
  disabled = undefined,
  readonly = undefined,
  required = undefined,
  ...controlProps
} = defineProps<FormControlProps & {
  label?: string
  options: readonly RadioGroupOption[]
  size?: ControlSize
  variant?: 'plain' | 'card'
  orientation?: 'horizontal' | 'vertical'
  modelValue?: string
  defaultValue?: string
  disabled?: boolean
  readonly?: boolean
}>()

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
defineSlots<{
  label?(): unknown
  'option-label'?(state: RadioGroupItemSlotProps & { option: RadioGroupOption }): unknown
}>()
const id = useId()
provideRequiredMessage(messages => messages.requiredChoice)
const recipe = computed(() => choiceRecipe({ appearance: variant, size }))
const state = useInputState({ get disabled() { return disabled }, get readonly() { return readonly }, get required() { return required } })
const { values, disabledValues } = useSelectionOptions(() => options)
</script>

<template>
  <div class="opus-radio-group">
    <span v-if="label || $slots['label']" :id="`${id}-label`" class="opus-radio-group__label"><slot name="label">{{ label }}</slot></span>
    <RadioGroupRoot
      v-bind="definedProps({
        ...$attrs,
        ...controlProps,
        disabled,
        readonly,
        required: state.required.value && state.editable.value,
        'aria-labelledby': $attrs['aria-labelledby'] ?? (label || $slots['label'] ? `${id}-label` : undefined),
      })"
      class="opus-radio-group__options"
      :items="values"
      :disabled-items="disabledValues"
      :orientation="orientation"
      @update:model-value="emit('update:modelValue', $event)"
    >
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
  font-weight: var(--opus-font-weight-semibold);
  overflow-wrap: anywhere;
}

.opus-radio-group :deep(.opus-radio-group__options) {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.375rem;
  min-inline-size: 0;
}

.opus-radio-group :deep(.opus-radio-group__options[aria-orientation="horizontal"]) {
  flex-flow: row wrap;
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
  border: var(--opus-frame-border-width) solid var(--opus-refused-line, var(--opus-radio-ring-color));
  border-radius: 50%;
  background-color: var(--opus-color-surface);
}

.opus-radio-group__dot {
  inline-size: calc(var(--opus-choice-box-size) / 2);
  block-size: calc(var(--opus-choice-box-size) / 2);
  border-radius: 50%;
  background-color: var(--opus-radio-dot-color);
}

.opus-choice[aria-checked="true"] .opus-radio-group__ring {
  border-color: var(--opus-refused-line, var(--opus-radio-dot-color));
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
