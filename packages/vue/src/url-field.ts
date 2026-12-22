import { defineComponent, type PropType } from 'vue'
import {
  useValidatedTextField,
  validatedTextFieldEmits,
  validatedTextFieldProps,
  type TextFieldMessages,
  type ValidatedTextFieldExpose,
  type ValidatedTextFieldProps,
} from './input/validated-text.js'

/** The attributes of a URL field. `disabled`, `readonly`, `required`, `name` and `form` are attributes, not declared props (see `ValidatedTextFieldProps`). */
export type URLFieldProps = ValidatedTextFieldProps
export type URLFieldMessages = TextFieldMessages
export type URLFieldExpose = ValidatedTextFieldExpose
export type { TextFieldIssue as URLFieldIssue } from '@sectile/dom/text'

/** A `type="url"` text field that accepts only the allow-listed schemes, `http` and `https` by default. */
const URLFieldImplementation = defineComponent({
  name: 'SectileURLField',
  inheritAttrs: false,
  props: {
    ...validatedTextFieldProps,
    /** Lower-case URL schemes the field accepts. */
    schemes: { type: Array as PropType<readonly string[]>, default: undefined },
    /**
     * A fixed scheme such as `https`. The input shows the address without it, `modelValue` and the submitted value are
     * the full URL, and `schemes` defaults to this one.
     */
    scheme: { type: String, default: undefined },
  },
  emits: validatedTextFieldEmits,
  setup(props, { attrs, emit, expose }) {
    const field = useValidatedTextField('url', undefined, props, attrs, {
      value: (value) => emit('update:modelValue', value),
      issue: (issue) => emit('issue-change', issue),
    })
    expose(field.expose)
    return field.render
  },
})

export const URLField = URLFieldImplementation as typeof URLFieldImplementation & {
  new(): InstanceType<typeof URLFieldImplementation> & ValidatedTextFieldExpose
}

export type URLFieldValueChangeHandler = (value: string) => void
