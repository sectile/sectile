<script setup lang="ts">
import { FormDescription, FormField, FormLabel, FormMessage, type FormFieldProps, type FormFieldSlotProps } from '@sectile/vue/form'
import { definedProps } from '../shared/control.attributes'
import { provideFormFieldLabel } from '../shared/field-label'
import { useMessages } from '../shared/opus.messages'
import { useIssueMessages } from '../text-input/text-field.composition'
import { formMessages } from './form.messages'

const { label, description, messages: ownMessages, ...fieldProps } = defineProps<FormFieldProps & {
  label?: string | undefined
  description?: string | undefined
}>()
provideFormFieldLabel(() => label || undefined)

defineSlots<{
  default?(state: FormFieldSlotProps): unknown
  label?(state: FormFieldSlotProps): unknown
  description?(state: FormFieldSlotProps): unknown
  message?(state: FormFieldSlotProps): unknown
}>()
const messages = useMessages('form', formMessages)
// An Opus control provides its own text. This is the text of a native input and of a control without one.
const textMessages = useIssueMessages()
const nativeMessages: NonNullable<FormFieldProps['messages']> = (issue, details) => {
  switch (issue) {
    case 'missing': return messages.value.required
    case 'incomplete': return messages.value.incomplete
    case 'unavailable':
    case 'reversed': return messages.value.unavailable
    // The browser words what a native input cannot read or bounds, because only it knows the format it asks for.
    case 'invalid-format':
    case 'out-of-range':
    case 'step-mismatch': return ''
    default: return textMessages.value(issue, details)
  }
}
</script>

<template>
  <FormField v-bind="definedProps(fieldProps)" v-slot="state" :messages="ownMessages ?? nativeMessages" class="opus-field opus-form-field" @invalid.capture.prevent>
    <FormLabel v-if="label || $slots['label']" class="opus-field-label opus-form-field__label">
      <slot name="label" v-bind="state">{{ label }}</slot>
      <span v-if="fieldProps.required && !fieldProps.disabled && !fieldProps.readonly" class="opus-form-field__required"> {{ messages.requiredMarker }}</span>
    </FormLabel>
    <slot v-bind="state" />
    <FormDescription v-if="description || $slots['description']" class="opus-form-field__description">
      <slot name="description" v-bind="state">{{ description }}</slot>
    </FormDescription>
    <FormMessage class="opus-form-field__error">
      <template v-if="$slots['message']" #default="messageState"><slot name="message" v-bind="messageState" /></template>
    </FormMessage>
  </FormField>
</template>

<style scoped>
.opus-form-field__description,
.opus-form-field__error {
  margin: 0;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
  overflow-wrap: anywhere;
}

.opus-form-field__error {
  color: var(--opus-color-danger-ink);
}

.opus-form-field__required {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
  font-weight: var(--opus-font-weight-regular);
}
</style>
