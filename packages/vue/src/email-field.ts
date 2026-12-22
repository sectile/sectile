import { defineComponent } from 'vue'
import {
  useValidatedTextField,
  validatedTextFieldEmits,
  validatedTextFieldProps,
  type TextFieldMessages,
  type ValidatedTextFieldExpose,
  type ValidatedTextFieldProps,
} from './input/validated-text.js'

/** The attributes of an email field. `disabled`, `readonly`, `required`, `name` and `form` are attributes, not declared props (see `ValidatedTextFieldProps`). */
export type EmailFieldProps = Omit<ValidatedTextFieldProps, 'schemes' | 'scheme'>
export type EmailFieldMessages = TextFieldMessages
export type EmailFieldExpose = ValidatedTextFieldExpose
export type { TextFieldIssue as EmailFieldIssue } from '@sectile/dom/text'

/** A `type="email"` text field whose platform validity is mapped to an issue code and a localized message. */
const EmailFieldImplementation = defineComponent({
  name: 'SectileEmailField',
  inheritAttrs: false,
  props: validatedTextFieldProps,
  emits: validatedTextFieldEmits,
  setup(props, { attrs, emit, expose }) {
    const field = useValidatedTextField('email', 'email', props, attrs, {
      value: (value) => emit('update:modelValue', value),
      issue: (issue) => emit('issue-change', issue),
    })
    expose(field.expose)
    return field.render
  },
})

export const EmailField = EmailFieldImplementation as typeof EmailFieldImplementation & {
  new(): InstanceType<typeof EmailFieldImplementation> & ValidatedTextFieldExpose
}

export type EmailFieldValueChangeHandler = (value: string) => void
