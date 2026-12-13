<script setup lang="ts">
import { FormDescription, FormField, FormLabel, FormMessage, type FormFieldProps, type FormFieldSlotProps } from '@sectile/vue/form'
import { definedProps } from '../shared/control.attributes'
import { provideFormFieldLabel } from '../shared/field-label'
import { useMessages } from '../shared/opus.messages'
import { formMessages } from './form.messages'

const { label, description, ...fieldProps } = defineProps<FormFieldProps & {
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
</script>

<template>
  <FormField v-bind="definedProps(fieldProps)" v-slot="state" class="opus-field opus-form-field" @invalid.capture.prevent>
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
  color: var(--opus-color-danger);
}

.opus-form-field__required {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
  font-weight: normal;
}
</style>
