<script setup lang="ts">
import { FormDescription, FormField, FormLabel, FormMessage, type FormFieldProps, type FormFieldSlotProps } from '@sectile/vue/form'
import { h, type FunctionalComponent } from 'vue'
import { definedProps } from '../shared/control.attributes'
import { provideFormFieldLabel } from '../shared/field-label'
import { useMessages } from '../shared/opus.messages'
import { useIssueMessages } from '../text-input/text-field.composition'
import { formMessages } from './form.messages'

const { label, description, layout = 'vertical', messages: ownMessages, ...fieldProps } = defineProps<FormFieldProps & {
  label?: string | undefined
  description?: string | undefined
  /** `row` puts the texts at the start and the control at the end, as a row of settings. A narrow place stacks them. */
  layout?: 'vertical' | 'row'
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
/** A row keeps the label and the description together, so that they wrap as one beside the control. */
const Texts: FunctionalComponent<{ row: boolean }> = ({ row }, { slots }) =>
  row ? h('div', { class: 'opus-form-field__texts' }, slots['default']?.()) : slots['default']?.()
/** The Form shows the message in place of the browser. Without one, only the browser does. */
function onInvalid(event: Event) {
  if ((event.target as HTMLInputElement).form?.matches('[data-scope="form"][data-part="root"]')) event.preventDefault()
}
</script>

<template>
  <FormField v-bind="definedProps(fieldProps)" v-slot="state" :messages="ownMessages ?? nativeMessages" class="opus-field opus-form-field"
    :data-layout="layout === 'row' ? 'row' : undefined" @invalid.capture="onInvalid">
    <Texts :row="layout === 'row'">
      <FormLabel v-if="label || $slots['label']" class="opus-field-label opus-form-field__label">
        <slot name="label" v-bind="state">{{ label }}</slot>
        <span v-if="fieldProps.required && !fieldProps.disabled && !fieldProps.readonly" class="opus-form-field__required"> {{ messages.requiredMarker }}</span>
      </FormLabel>
      <FormDescription v-if="layout === 'row' && (description || $slots['description'])" class="opus-form-field__description">
        <slot name="description" v-bind="state">{{ description }}</slot>
      </FormDescription>
    </Texts>
    <div v-if="layout === 'row'" class="opus-form-field__control"><slot v-bind="state" /></div>
    <slot v-else v-bind="state" />
    <FormDescription v-if="layout !== 'row' && (description || $slots['description'])" class="opus-form-field__description">
      <slot name="description" v-bind="state">{{ description }}</slot>
    </FormDescription>
    <FormMessage class="opus-form-field__error">
      <template v-if="$slots['message']" #default="messageState"><slot name="message" v-bind="messageState" /></template>
    </FormMessage>
  </FormField>
</template>

<style scoped>
.opus-form-field[data-layout="row"] {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-sm) var(--opus-space-lg);

  > .opus-form-field__error { flex: 1 0 100%; }
}

.opus-form-field[data-layout="row"] + .opus-form-field[data-layout="row"] {
  margin-block-start: var(--opus-space-md);
  padding-block-start: var(--opus-space-md);
  border-block-start: 1px solid var(--opus-color-divider);
}

/* A form has a gap of its own between its fields. */
.opus-form > .opus-form-field[data-layout="row"] + .opus-form-field[data-layout="row"] { margin-block-start: 0; }

/* Beside the control the texts take the rest of the row. Below them the control has a line of its own and fills it. */
.opus-form-field__texts {
  display: grid;
  flex: 9999 1 auto;
  gap: var(--opus-space-2xs);
  min-inline-size: 0;

  /* A text asks for its own width and for no more than 12rem, so the control stays beside a few words and beside a long text
     that wraps. The percentage counts only once the row has its width, and the text fills its place then. */
  > * {
    min-inline-size: 100%;
    max-inline-size: 12rem;
  }
}

.opus-form-field__control {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-sm);
  min-inline-size: 0;
  max-inline-size: 100%;
}

.opus-form-field__description,
.opus-form-field__error {
  margin: 0;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-caption);
  overflow-wrap: anywhere;
}

.opus-form-field__error {
  color: var(--opus-color-danger-ink);
}

.opus-form-field__required {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-caption);
  font-weight: var(--opus-font-weight-regular);
}
</style>
