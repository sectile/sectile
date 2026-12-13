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
export type UrlFieldProps = ValidatedTextFieldProps
export type UrlFieldMessages = TextFieldMessages
export type UrlFieldExpose = ValidatedTextFieldExpose
export type { TextFieldIssue as UrlFieldIssue } from '@sectile/dom/text'

/** A `type="url"` text field that accepts only the allow-listed schemes, `http` and `https` by default. */
const UrlFieldImplementation = defineComponent({
  name: 'SectileUrlField',
  inheritAttrs: false,
  props: {
    ...validatedTextFieldProps,
    /** Lower-case URL schemes the field accepts. */
    schemes: { type: Array as PropType<readonly string[]>, default: undefined },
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

export const UrlField = UrlFieldImplementation as typeof UrlFieldImplementation & {
  new(): InstanceType<typeof UrlFieldImplementation> & ValidatedTextFieldExpose
}

export type UrlFieldValueChangeHandler = (value: string) => void
