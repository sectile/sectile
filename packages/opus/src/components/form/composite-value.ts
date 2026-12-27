import { compositeControlCapabilities, provideFormControlOwner, useFormControl, type FormSubmissionRegistration } from '@sectile/vue/form'
import { templateScope } from '@sectile/vue/primitive'
import { cloneVNode, h, isVNode, mergeProps, onMounted, onUpdated, shallowRef, type VNodeChild } from 'vue'
import { useInputState, type FormControlProps } from '../shared/control.attributes'
import { useMessages } from '../shared/opus.messages'
import { formMessages } from './form.messages'

type Props = { [Key in keyof FormControlProps]?: FormControlProps[Key] | undefined } & {
  disabled?: boolean | undefined
  readonly?: boolean | undefined
}
const ownedSubmission = ['name', 'form', 'disabled', 'readonly', 'required'] as const

// This adapter is for widgets without a native validation target for the whole value.
export function useCompositeValueForm(props: Props, options: {
  values: () => readonly string[]
  complete?: () => boolean
  focus: string
  reset?: () => void
  requiredMessage?: string
  /** The control holds a list, so the values of the Form do too, also for one value and for none. */
  multiple?: boolean
}) {
  const state = useInputState(props)
  const messages = useMessages('form', formMessages)
  const constraint = shallowRef<HTMLSelectElement>()
  // Keep the visible control as the first sibling, including with as-child projection.
  const root = () => (constraint.value?.previousElementSibling as HTMLElement | undefined) ?? null
  const focusTarget = () => {
    const element = root()
    return element?.matches(options.focus) ? element : element?.querySelector<HTMLElement>(options.focus) ?? element
  }
  const submissions = new Map<number, HTMLInputElement>()
  const field = useFormControl({
    element: root,
    focusTarget,
    validationTarget: () => constraint.value ?? null,
    labelMode: 'labelledby',
    capabilities: { ...compositeControlCapabilities, name: true, form: true },
    submissions: () => [...submissions.keys()].map((index): FormSubmissionRegistration => ({
      element: () => submissions.get(index) ?? null,
      explicit: ownedSubmission,
    })),
    ...(options.reset === undefined ? {} : { reset: options.reset }),
    ...(options.multiple ? { multiple: () => !state.disabled.value } : {}),
  })
  provideFormControlOwner()

  function syncNativeConstraint() {
    const element = constraint.value
    const complete = options.complete?.() ?? options.values().length > 0
    element?.setCustomValidity(element.required && !element.disabled && !complete
      ? options.requiredMessage ?? messages.value.requiredSelection
      : '')
  }
  onMounted(syncNativeConstraint)
  onUpdated(syncNativeConstraint)

  return (visual: (bindings: Record<string, unknown>) => VNodeChild) => {
    const { name, form, 'aria-required': _ariaRequired, 'aria-disabled': _ariaDisabled,
      'aria-readonly': _ariaReadonly, ...metadata } = field.controlProps.value
    const control = visual(mergeProps(metadata, { disabled: state.disabled.value, readonly: state.readonly.value }))
    const fieldName = props.name ?? name as string | undefined
    const formId = props.form ?? form as string | undefined
    if (!field.participating && fieldName === undefined && formId === undefined && !state.required.value) return control

    const values = options.values()
    const complete = options.complete?.() ?? values.length > 0
    // Vue marks no root where several stand side by side.
    const scope = templateScope()
    return [scope && isVNode(control) ? cloneVNode(control, scope) : control, h('select', {
      ref: (element: unknown) => {
        constraint.value = element instanceof HTMLSelectElement ? element : undefined
        syncNativeConstraint()
      },
      class: 'opus-form-constraint',
      form: formId,
      tabindex: -1,
      'aria-hidden': 'true',
      required: state.required.value,
      disabled: !state.editable.value,
      value: complete ? '1' : '',
      onInvalid(event: Event) {
        if (event.defaultPrevented) return
        event.preventDefault()
        focusTarget()?.focus()
      },
    }, [h('option', { value: '', selected: !complete }), h('option', { value: '1', selected: complete })]),
    ...(fieldName === undefined ? [] : values.map((value, index) => h('input', {
      key: index,
      ref: (element: unknown) => {
        if (element instanceof HTMLInputElement) submissions.set(index, element)
        else submissions.delete(index)
      },
      type: 'hidden',
      name: fieldName,
      form: formId,
      disabled: state.disabled.value,
      value,
    })))]
  }
}
