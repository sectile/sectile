import {
  computed,
  defineComponent,
  h,
  mergeProps,
  type PropType,
  type SlotsType,
  type VNodeChild,
} from 'vue'
import { createToggleButtonController, type ToggleButtonEvent, type ToggleButtonState } from '@sectile/core/toggle-button'
import { getToggleButtonAttributes } from '@sectile/dom/toggle-button'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { useValueControl } from './internal/value-control.js'

export interface ToggleButtonProps {
  readonly modelValue?: boolean
  readonly defaultValue?: boolean
  readonly disabled?: boolean
  readonly?: boolean
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export interface ToggleButtonSlotProps {
  readonly pressed: boolean
  readonly disabled: boolean
  readonly: boolean
}

export const ToggleButton = defineComponent({
  name: 'SectileToggleButton',
  inheritAttrs: false,
  props: {
    modelValue: { type: Boolean, default: undefined },
    defaultValue: { type: Boolean, default: false },
    disabled: { type: Boolean, default: false },
    readonly: { type: Boolean, default: false },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' },
    asChild: { type: Boolean, default: false },
  },
  emits: {
    'update:modelValue': (_value: boolean): boolean => true,
  },
  slots: Object as SlotsType<{
    default: (props: ToggleButtonSlotProps) => VNodeChild
  }>,
  setup(props, { attrs, emit, slots }) {
    const { state, send } = useValueControl<ToggleButtonState, ToggleButtonEvent, boolean>({
      name: ['ToggleButton', 'modelValue'],
      read: () => props.modelValue,
      initial: props.defaultValue,
      flags: () => props,
      create: (pressed, controlled, interaction) => createToggleButtonController({
        ...(controlled ? { pressed } : { defaultPressed: pressed }),
        ...interaction,
        onPressedChange: (next) => { emit('update:modelValue', next) },
      }),
    })

    const slotProps = computed<ToggleButtonSlotProps>(() => Object.freeze({
      pressed: state.value.pressed,
      disabled: props.disabled,
      readonly: props.readonly,
    }))
    const attributes = computed(() => getToggleButtonAttributes(state.value, {
      disabled: props.disabled,
      readOnly: props.readonly,
      native: true,
    }))
    const handleClick = (event: MouseEvent): void => {
      if (!event.defaultPrevented) send('toggle')
    }

    return (): VNodeChild => h(Primitive, mergeProps(
      attrs,
      attributes.value as unknown as Record<string, unknown>,
      {
        as: props.as,
        asChild: props.asChild,
        ...(props.as === 'button' && !props.asChild ? { type: 'button' } : {}),
        onClick: handleClick,
      },
    ), {
      default: () => slots['default']?.(slotProps.value),
    })
  },
})

export type ToggleButtonValueChangeHandler = (value: boolean) => void
