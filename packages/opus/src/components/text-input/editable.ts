import { CancelIcon, ConfirmIcon } from '../shared/icons'
import {
  EditableArea,
  EditableCancelTrigger,
  EditableInput,
  EditablePreview,
  EditableRoot,
  EditableSubmitTrigger,
  type EditableRootProps,
  type EditableRootSlotProps,
} from '@sectile/vue/editable'
import { defineComponent, h, useId, type PropType } from 'vue'
import { definedProps, splitSpokenAttrs, type FormControlProps } from '../shared/control.attributes'
import { controlRecipe, controlSizeProp, type ControlSize } from '../shared/control.style'
import { messageText, useMessages } from '../shared/opus.messages'
import { withPolicyProps, type WithPolicyProps } from '../shared/policy-props'
import { iconButtonPart } from '../button/icon-button.composition'
import { provideNativeTextMessages } from './text-field.composition'
import { textInputMessages } from './text-input.messages'

type EditableInstance = InstanceType<typeof EditableRoot>
type EditableCompositionInstance = new () => Omit<EditableInstance, '$props' | '$slots'> & {
  $props: Omit<EditableInstance['$props'], 'asChild'> & FormControlProps & {
    placeholder?: string
    size?: ControlSize
    id?: string
    autocomplete?: string
    showActions?: boolean
    invalidMessage?: string
  }
}

const SaveButton = iconButtonPart(EditableSubmitTrigger, ConfirmIcon, messageText('textInput', textInputMessages, 'saveEdit'), { variant: 'ghost' })
const CancelButton = iconButtonPart(EditableCancelTrigger, CancelIcon, messageText('textInput', textInputMessages, 'cancelEdit'), { variant: 'ghost' })

const EditableComposition = defineComponent({
  inheritAttrs: false,
  props: {
    placeholder: String,
    size: controlSizeProp,
    id: String,
    name: String,
    form: String,
    required: { type: Boolean, default: undefined },
    autocomplete: String,
    showActions: Boolean,
    policies: Object as PropType<EditableRootProps['policies']>,
    invalidMessage: String,
  },
  setup(props, { attrs }) {
    const messageID = useId()
    const messages = useMessages('textInput', textInputMessages)
    provideNativeTextMessages(() => props.invalidMessage)

    function focusInvalidPreview(event: Event) {
      const input = event.target
      if (!(input instanceof HTMLInputElement) || !input.hidden) return
      event.preventDefault()
      input.parentElement?.querySelector<HTMLElement>('[data-part="preview"]')?.focus()
    }

    return () => {
      const { showActions, policies, invalidMessage, size, ...inputProps } = props
      const labels = messages.value
      const { spoken: { 'aria-label': name, 'aria-labelledby': labelledBy, ...said }, rest } = splitSpokenAttrs(attrs)
      return h(EditableRoot, {
        as: 'span',
        ...rest,
        ...definedProps({ label: (rest['label'] ?? name) as string | undefined }),
        asChild: false,
        ...definedProps({ name: props.name, required: props.required, policies }),
      }, {
        default: (state: EditableRootSlotProps) => {
          const invalid = Boolean(invalidMessage && state.invalid)
          return [
            h(EditableArea, { as: 'span', ...(size && controlRecipe({ size }).root) }, () => [
              h(EditablePreview, {
                as: 'button',
                type: 'button',
                disabled: state.disabled,
                'data-placeholder': !state.value && !!props.placeholder || undefined,
                ...said,
                ...(state.readonly && !state.disabled ? { 'aria-description': labels.readonly } : {}),
              }, () => state.value || props.placeholder || labels.edit),
              h(EditableInput, {
                ...said,
                ...definedProps({ 'aria-labelledby': labelledBy }),
                ...definedProps(inputProps),
                ...(invalid ? { 'aria-invalid': true, 'aria-errormessage': messageID } : {}),
                onInvalid: focusInvalidPreview,
              }),
              showActions ? h(SaveButton) : null,
              showActions ? h(CancelButton) : null,
            ]),
            invalidMessage ? h('small', {
              id: messageID,
              class: 'opus-editable__message',
              'aria-live': 'polite',
            }, invalid ? invalidMessage : '') : null,
          ]
        },
      })
    }
  },
}) as unknown as EditableCompositionInstance

const editablePolicyProps = { normalize: true, validate: true, allowEmpty: ['allowEmpty', true] } as const
export const UIEditable: WithPolicyProps<typeof EditableComposition, typeof editablePolicyProps> =
  withPolicyProps(EditableComposition, editablePolicyProps)
