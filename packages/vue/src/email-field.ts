import { defineComponent } from 'vue'
import {
  useValidatedTextField,
  validatedTextFieldEmits,
  validatedTextFieldProps,
  type TextFieldMessages,
  type ValidatedTextFieldProps,
} from './input/validated-text.js'

export type EmailFieldProps = Omit<ValidatedTextFieldProps, 'schemes'>
export type EmailFieldMessages = TextFieldMessages
export type { TextFieldIssue as EmailFieldIssue } from '@sectile/dom/text'

/** A `type="email"` text field whose platform validity is mapped to an issue code and a localized message. */
export const EmailField = defineComponent({
  name: 'SectileEmailField',
  inheritAttrs: false,
  props: validatedTextFieldProps,
  emits: validatedTextFieldEmits,
  setup(props, { attrs, emit }) {
    return useValidatedTextField('email', 'email', props, attrs, {
      value: (value) => emit('update:modelValue', value),
      issue: (issue) => emit('issue-change', issue),
    })
  },
})

export type EmailFieldValueChangeHandler = (value: string) => void
