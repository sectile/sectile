import {
  h,
  mergeProps,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  shallowRef,
  watch,
  type ComponentPublicInstance,
  type PropType,
  type VNodeChild,
} from 'vue'
import {
  connectTextValidity,
  type TextFieldIssue,
  type TextIssueDetails,
  type TextValidityConnection,
  type TextValidityOptions,
} from '@sectile/dom/text'
import { provideFormControlReset, useFormFieldDefaults } from '../form/control.js'
import { TextField, type TextFieldExpose } from '../text.js'

export type TextFieldMessages = (issue: TextFieldIssue, details: TextIssueDetails) => string

/**
 * The attributes of a validated text field, for typing a consumer's props. `disabled`, `readonly`, `required`, `name`
 * and `form` are listed here but the components do not declare them as props, so `$props` omits them: they reach the
 * inner text field as attributes when written, which lets Form tell an authored value from an inherited default.
 */
export interface ValidatedTextFieldProps {
  readonly modelValue?: string | undefined
  readonly defaultValue?: string | undefined
  /** The localized text of an issue; without it the browser's own message stands. */
  readonly messages?: TextFieldMessages | undefined
  readonly disabled?: boolean | undefined
  readonly?: boolean | undefined
  readonly required?: boolean | undefined
  readonly name?: string | undefined
  readonly form?: string | undefined
  readonly placeholder?: string | undefined
  readonly autocomplete?: string | undefined
  readonly schemes?: readonly string[] | undefined
}

/**
 * The props shared by the platform-validated text fields. `disabled`, `readonly`, `required`, `name` and `form` are
 * deliberately not declared: Form tells an authored attribute from an inherited default by its presence on the
 * vnode, so they fall through to the inner `TextField` only when the consumer wrote them.
 */
export const validatedTextFieldProps = {
  modelValue: { type: String, default: undefined },
  defaultValue: { type: String, default: '' },
  messages: { type: Function as PropType<TextFieldMessages>, default: undefined },
  placeholder: { type: String, default: undefined },
  autocomplete: { type: String, default: undefined },
} as const

export const validatedTextFieldEmits = {
  'update:modelValue': (_value: string): boolean => true,
  'issue-change': (_issue: TextFieldIssue | null): boolean => true,
}

export interface ValidatedTextFieldEmitters {
  readonly value: (value: string) => void
  readonly issue: (issue: TextFieldIssue | null) => void
}

export interface ValidatedTextFieldExpose {
  /** Empty the field through the text owner; false while it is disabled, read-only or unavailable. */
  clear(): boolean
}

/**
 * Render a `TextField` of one native type and keep its platform validity mapped to an issue code.
 * The DOM validity connection is created after mount and released before unmount.
 */
export function useValidatedTextField(
  type: 'email' | 'url',
  defaultAutocomplete: string | undefined,
  props: Readonly<ValidatedTextFieldProps>,
  attrs: Record<string, unknown>,
  emit: ValidatedTextFieldEmitters,
): { readonly render: () => VNodeChild; readonly expose: ValidatedTextFieldExpose } {
  const field = shallowRef<(ComponentPublicInstance & TextFieldExpose) | null>(null)
  let validity: TextValidityConnection | null = null
  // Read the latest messages at the time an issue is localized, so a new function needs no new connection.
  const localize: NonNullable<TextValidityOptions['message']> = (issue, details) => props.messages?.(issue, details) ?? ''
  const connect = (): void => {
    validity?.disconnect()
    validity = null
    const element = field.value?.$el
    if (!(element instanceof HTMLInputElement)) return
    validity = connectTextValidity({
      element,
      ...(props.schemes === undefined ? {} : { schemes: props.schemes }),
      message: localize,
      onIssueChange: emit.issue,
    })
  }
  // A reset restores the native value after the text connection remounts, one microtask later.
  provideFormControlReset(() => queueMicrotask(() => queueMicrotask(() => validity?.refresh())))
  onMounted(connect)
  // The value, `required` and length attributes reach the element during this patch.
  onUpdated(() => validity?.refresh())
  // A new allow-list or message function can change the issue of the text that is already there; the connection
  // reports it. An inline array that lists the same schemes is not a change.
  watch(() => props.schemes, (next, previous) => { if (!sameList(next, previous)) validity?.configure({ schemes: next }) })
  watch(() => props.messages, () => validity?.configure({ message: localize }))
  // `required`, `disabled` and `readonly` inherited from a Form field reach the inner text field without
  // rendering this component, so its `onUpdated` does not see them. Read after the inner patch.
  const inherited = useFormFieldDefaults()
  watch(() => {
    const flags = inherited?.value
    return flags === undefined ? 0 : (flags.required ? 1 : 0) | (flags.disabled ? 2 : 0) | (flags.readonly ? 4 : 0)
  }, () => validity?.refresh(), { flush: 'post' })
  onBeforeUnmount(() => {
    validity?.disconnect()
    validity = null
  })
  return {
    render: () => h(TextField, mergeProps(attrs, {
      ref: field,
      type,
      modelValue: props.modelValue,
      defaultValue: props.defaultValue,
      placeholder: props.placeholder,
      autocomplete: props.autocomplete ?? defaultAutocomplete,
      'onUpdate:modelValue': (value: string | number) => emit.value(String(value)),
    })),
    expose: { clear: () => field.value?.clear() ?? false },
  }
}

/** Whether two short lists hold the same items in the same order; an inline array is a new identity on every render. */
function sameList(a: readonly string[] | undefined, b: readonly string[] | undefined): boolean {
  if (a === b) return true
  if (a === undefined || b === undefined || a.length !== b.length) return false
  for (let index = 0; index < a.length; index++) if (a[index] !== b[index]) return false
  return true
}
