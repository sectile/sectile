import {
  computed, defineComponent, h, mergeProps, nextTick, onBeforeUnmount, onMounted, onUpdated, shallowRef, watch,
  type ComponentPublicInstance, type PropType, type VNodeChild,
} from 'vue'
import { connectTelField, type TelFieldConnection, type TelFieldPolicies } from '@sectile/dom/tel-field'
import type { TextFieldIssue, TextIssueDetails } from '@sectile/dom/text'
import { visuallyHiddenInputStyle } from './input/native-input.js'
import type { TextFieldMessages } from './input/validated-text.js'
import { useControlledStateInvariant } from './internal/controlled-state.js'
import { withSubmission } from './internal/template-scope.js'
import {
  hiddenValueSubmissionCapabilities, provideFormControlOwner, useCompositeFormControl, useFormControlFlags, useFormSubmissionProps,
} from './form/control.js'
import { TextField, type TextFieldExpose } from './text.js'

export interface TelFieldProps {
  /** The canonical value, or null when the field is empty or its draft is not a number. */
  readonly modelValue?: string | null
  readonly defaultValue?: string | null
  readonly policies?: TelFieldPolicies
  readonly messages?: TextFieldMessages
  readonly disabled?: boolean
  readonly?: boolean
  readonly required?: boolean
  readonly name?: string
  readonly form?: string
  readonly placeholder?: string
  readonly autocomplete?: string
}
export type { TelFieldPolicies }
export { koreaTelPolicies } from '@sectile/core/tel-format'
export type TelFieldIssue = TextFieldIssue
export interface TelFieldExpose {
  /** Empty the field and commit the empty value; false while it is disabled, read-only or unavailable. */
  clear(): boolean
}

const identity = (value: string): string => value

/**
 * A `type="tel"` field holding a canonical value. The visible input carries the text, `required` and the validity;
 * a hidden input carries the canonical value under `name`. A draft is committed on Enter, change and blur.
 */
const TelFieldImplementation = defineComponent({
  name: 'SectileTelField', inheritAttrs: false,
  props: {
    modelValue: { type: String as PropType<string | null>, default: undefined },
    defaultValue: { type: String as PropType<string | null>, default: null },
    policies: { type: Object as PropType<TelFieldPolicies>, default: undefined },
    messages: { type: Function as PropType<TextFieldMessages>, default: undefined },
    disabled: { type: Boolean, default: false }, readonly: { type: Boolean, default: false }, required: { type: Boolean, default: false },
    name: { type: String, default: undefined }, form: { type: String, default: undefined },
    placeholder: { type: String, default: undefined }, autocomplete: { type: String, default: 'tel' },
  },
  emits: {
    'update:modelValue': (_value: string | null): boolean => true,
    'issue-change': (_issue: TextFieldIssue | null): boolean => true,
  },
  setup(props, { attrs, emit, expose }) {
    const flags = useFormControlFlags(props)
    const controlled = useControlledStateInvariant('TelField', 'modelValue', () => props.modelValue)
    const field = shallowRef<(ComponentPublicInstance & TextFieldExpose) | null>(null)
    const hidden = shallowRef<HTMLInputElement | null>(null)
    const display = (value: string | null): string => value === null ? '' : (props.policies?.format ?? identity)(value)
    const initial = controlled ? props.modelValue ?? null : props.defaultValue
    const own = shallowRef<string | null>(initial)
    const text = shallowRef(display(initial))
    const canonical = computed(() => controlled ? props.modelValue ?? null : own.value)
    let connection: TelFieldConnection | null = null
    // Read the latest messages at the time an issue is localized.
    const localize = (issue: TextFieldIssue, details: TextIssueDetails): string => props.messages?.(issue, details) || participation.message(issue, details)
    const connect = (): void => {
      connection?.disconnect()
      connection = null
      const element = field.value?.$el
      if (!(element instanceof HTMLInputElement)) return
      connection = connectTelField({
        element,
        getText: () => field.value?.getTextSnapshot()?.text ?? null,
        setText: (next) => { text.value = next },
        ...(props.policies === undefined ? {} : { policies: props.policies }),
        message: localize,
        ...(controlled ? { value: canonical.value } : { defaultValue: canonical.value }),
        onValueChange: (value) => {
          own.value = value
          emit('update:modelValue', value)
          if (!controlled) {
            // A form can read the hidden input before the next render writes it.
            if (hidden.value !== null) hidden.value.value = value ?? ''
            return
          }
          // A parent that keeps its value refuses the proposal; the connection then returns to it.
          void nextTick(() => {
            const accepted = props.modelValue ?? null
            if (connection !== null && connection.getValue() !== accepted) connection.syncControlledValues({ value: accepted })
          })
        },
        onIssueChange: (issue) => emit('issue-change', issue),
      })
    }
    // A reset returns to the default, or to the owner's value when the field is controlled, and drops a kept draft.
    const restore = (): void => {
      const value = controlled ? props.modelValue ?? null : props.defaultValue
      own.value = value
      connection?.syncControlledValues({ value, discardDraft: true })
    }
    const submissionProps = useFormSubmissionProps({ element: hidden, capabilities: hiddenValueSubmissionCapabilities }, props)
    const participation = useCompositeFormControl({
      root: () => field.value?.$el instanceof HTMLInputElement ? field.value.$el : null,
      labelMode: 'for',
      submissions: [{ element: hidden, capabilities: hiddenValueSubmissionCapabilities }],
      reset: () => { queueMicrotask(restore) },
      prepareSubmission: () => connection?.prepareSubmission(),
    })
    provideFormControlOwner()
    expose({
      clear: () => {
        if (field.value?.clear() !== true) return false
        // The empty draft reaches the text owner during the next patch; settling it commits null.
        void nextTick(() => connection?.commit())
        return true
      },
    } satisfies TelFieldExpose)
    onMounted(connect)
    // `required` and the text reach the element during this patch.
    onUpdated(() => connection?.refresh())
    watch(() => props.modelValue, (value) => { if (controlled && value !== undefined) connection?.syncControlledValues({ value }) })
    // Policies and messages change without a new connection: it keeps the draft, the committed value and the issue.
    watch(() => props.policies, policies => connection?.configure({ policies }))
    watch(() => props.messages, () => connection?.configure({ message: localize }))
    onBeforeUnmount(() => {
      connection?.disconnect()
      connection = null
    })
    return (): VNodeChild => {
      const visible = h(TextField, mergeProps(attrs, participation.controlProps.value, {
        ref: field,
        type: 'tel',
        modelValue: text.value,
        // They are meant for the canonical value. A number would take the zero in front from the text.
        modelModifiers: undefined,
        disabled: flags.value.disabled,
        readonly: flags.value.readonly,
        required: flags.value.required,
        placeholder: props.placeholder,
        autocomplete: props.autocomplete,
        // The form checks and settles the input a person types into, although the hidden one carries the value.
        form: submissionProps.value['form'],
        'onUpdate:modelValue': (value: string | number) => { text.value = String(value) },
      }))
      if (!participation.participating && props.name === undefined && props.form === undefined) return visible
      return withSubmission(visible, h('input', {
        ref: (element: unknown) => { hidden.value = element instanceof HTMLInputElement ? element : null },
        type: 'hidden', ...submissionProps.value, value: canonical.value ?? '', style: visuallyHiddenInputStyle,
      }))
    }
  },
})

export const TelField = TelFieldImplementation as typeof TelFieldImplementation & {
  new(): InstanceType<typeof TelFieldImplementation> & TelFieldExpose
}

export type TelFieldValueChangeHandler = (value: string | null) => void
export type TelFieldIssueChangeHandler = (issue: TelFieldIssue | null) => void
