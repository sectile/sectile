import {
  computed, defineComponent, h, inject, mergeProps, provide, shallowRef, ssrContextKey,
  type ComputedRef, type PropType, type SlotsType, type VNodeChild,
} from 'vue'
import { unwrap } from '@sectile/core/result'
import {
  connectColorPicker,
  createColorPickerController,
  formatColorValue,
  getColorAreaValue,
  getColorCoordinates,
  getColorPickerPartProjection,
  getColorPickerRootAttributes,
  getColorPickerText,
  type ColorAreaValue,
  type ColorChannel,
  type ColorCoordinate,
  type ColorCoordinateValue,
  type ColorFormat,
  type ColorModel,
  type ColorPickerConfiguration,
  type ColorPickerConnection,
  type ColorPickerControlledValues,
  type ColorPickerController,
  type ColorPickerPart,
  type ColorPickerPartProjection,
  type ColorPickerPolicies,
  type ColorPickerShapePart,
  type ColorPickerState,
  type ColorValue,
} from '@sectile/dom/color-picker'
import {
  hiddenInputSubmissionCapabilities,
  useCompositeFormControl,
  useFormSubmissionProps,
  useFormControlFlags,
} from './form/control.js'
import { ownedValue, useCompositeControl } from './internal/composite-control.js'
import { useItemElement, type ElementRegistry } from './internal/element-connection.js'
import { renderDescribedPart, triggerDisabledAttributes } from './internal/part-contract.js'
import { withSubmission } from './internal/template-scope.js'
import { Primitive, type PrimitiveAs } from './primitive.js'

export type {
  ColorAreaValue, ColorChannel, ColorCoordinate, ColorCoordinateValue, ColorFormat, ColorModel, ColorPickerPolicies, ColorValue,
} from '@sectile/dom/color-picker'

export interface ColorPickerRootProps extends ColorPickerPolicies {
  readonly modelValue?: string
  readonly defaultValue?: string
  readonly draft?: string | null
  readonly defaultDraft?: string | null
  readonly format?: ColorFormat
  readonly defaultFormat?: ColorFormat
  readonly disabled?: boolean
  readonly?: boolean
  readonly label?: string
  readonly name?: string
  readonly form?: string
  readonly required?: boolean
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export interface ColorPickerRootSlotProps {
  readonly value: ColorValue
  readonly text: string
  readonly cssColor: string
  readonly draft: string | null
  readonly format: ColorFormat
  readonly channel: ColorChannel
  readonly area: ColorAreaValue
  readonly coordinates: readonly ColorCoordinateValue[]
  readonly disabled: boolean
  readonly: boolean
}
export interface ColorPickerPartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface ColorPickerChannelInputProps extends ColorPickerPartProps { readonly channel: ColorChannel }
export interface ColorPickerFormatTriggerProps extends ColorPickerPartProps { readonly format: ColorFormat }
export interface ColorPickerCoordinateInputProps extends ColorPickerPartProps { readonly format: ColorModel; readonly coordinate: ColorCoordinate }
export type ColorPickerCoordinateSliderProps = ColorPickerCoordinateInputProps

export type ColorPickerValueChangeHandler = (value: string) => void
export type ColorPickerDraftChangeHandler = (value: string | null) => void
export type ColorPickerFormatChangeHandler = (value: ColorFormat) => void

interface RootContext {
  readonly state: ComputedRef<ColorPickerRootSlotProps>
  readonly parts: Pick<ElementRegistry<ColorPickerPart>, 'register' | 'release'>
  project(part: ColorPickerPart): ColorPickerPartProjection
  setFormat(format: ColorFormat): void
}
type RootSlots = SlotsType<{ default: (props: ColorPickerRootSlotProps) => VNodeChild }>
type RootSlot = ((props: ColorPickerRootSlotProps) => VNodeChild) | undefined
type Attributes = Readonly<Record<string, unknown>>

const rootKey = Symbol('SectileColorPickerRoot')
const areaKey = Symbol('SectileColorPickerArea')

export const ColorPickerRoot = /* @__PURE__ */ defineComponent({
  __sectileFormLabelMode: 'labelledby',
  name: 'SectileColorPickerRoot', inheritAttrs: false,
  props: {
    modelValue: { type: String, default: undefined }, defaultValue: { type: String, default: '#5b6df6' },
    draft: { type: String as PropType<string | null>, default: undefined },
    defaultDraft: { type: String as PropType<string | null>, default: null },
    format: { type: String as PropType<ColorFormat>, default: undefined },
    defaultFormat: { type: String as PropType<ColorFormat>, default: 'hex' },
    allowAlpha: { type: Boolean, default: false },
    // Without a step of the application the arrow keys are those of the native inputs.
    channelStep: { type: Number, default: undefined }, alphaStep: { type: Number, default: undefined },
    disabled: { type: Boolean, default: false }, readonly: { type: Boolean, default: false },
    label: { type: String, default: undefined }, name: { type: String, default: undefined },
    form: { type: String, default: undefined }, required: { type: Boolean, default: false },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false },
  },
  emits: {
    'update:modelValue': (_value: string): boolean => true,
    'update:draft': (_value: string | null): boolean => true,
    'update:format': (_value: ColorFormat): boolean => true,
  },
  slots: Object as RootSlots,
  setup(props, { attrs, emit, slots }) {
    const flags = useFormControlFlags(props), submission = shallowRef<HTMLInputElement | null>(null)
    const { controller, state: held, configuration, reset, connected } = useCompositeControl<
      ColorPickerState, ColorPickerConfiguration, ColorPickerControlledValues, ColorPickerController, ColorPickerConnection
    >({
      configuration: computed<ColorPickerConfiguration>(() => ({
        allowAlpha: props.allowAlpha, disabled: flags.value.disabled, readOnly: flags.value.readonly,
        ...(props.channelStep === undefined ? {} : { channelStep: props.channelStep }),
        ...(props.alphaStep === undefined ? {} : { alphaStep: props.alphaStep }),
        ...(props.label === undefined ? {} : { label: props.label }),
      })),
      values: {
        value: ownedValue<ColorPickerState, ColorPickerConfiguration, ColorValue | string>({
          name: ['ColorPickerRoot', 'modelValue'], initial: props.defaultValue, read: () => props.modelValue,
          tell: (value) => { emit('update:modelValue', toHex(value as ColorValue)) },
        }),
        draft: ownedValue<ColorPickerState, ColorPickerConfiguration, string | null>({
          name: ['ColorPickerRoot', 'draft'], initial: props.defaultDraft, read: () => props.draft,
          tell: (draft) => { emit('update:draft', draft) },
        }),
        format: ownedValue<ColorPickerState, ColorPickerConfiguration, ColorFormat>({
          name: ['ColorPickerRoot', 'format'], initial: props.defaultFormat, read: () => props.format,
          tell: (format) => { emit('update:format', format) },
        }),
      },
      create: (options) => createColorPickerController(options),
      connect: (picker, root) => connectColorPicker({
        controller: picker, root, message: participation.message,
        onUpdate: () => {
          // A form can read the hidden input before the next render writes it.
          if (submission.value !== null) submission.value.value = toHex(held.value.value)
        },
      }),
    })
    const state = computed<ColorPickerRootSlotProps>(() => {
      const { value, draft, format, channel } = held.value, { disabled = false, readOnly = false } = configuration.value
      return Object.freeze({
        value, draft, format, channel, disabled, readonly: readOnly,
        text: getColorPickerText(held.value), cssColor: unwrap(formatColorValue(value, 'rgb')),
        area: unwrap(getColorAreaValue(held.value)), coordinates: unwrap(getColorCoordinates(held.value, format)),
      })
    })

    /** The parts of which there is one, for the form that leads a person to the color picker. */
    const named = new Map<ColorPickerPart, HTMLElement>()
    const find = (...parts: readonly ColorPickerPart[]): HTMLElement | null =>
      parts.map((part) => named.get(part)).find((element) => element !== undefined) ?? connected.element.value ?? null
    const parts = connected.registry<ColorPickerPart>((connection, element, part) => {
      if (isShape(part)) connection.setPartAttributes(element, part)
      else if (element instanceof HTMLInputElement) connection.setPartAttributes(element, part)
    },(connection, element) => { connection.releasePart(element) })

    const submissionProps = useFormSubmissionProps({ element: submission, capabilities: hiddenInputSubmissionCapabilities }, props)
    const participation = useCompositeFormControl({
      root: connected.element,
      focusTarget: () => find('text-input', 'native-input', 'area-saturation', 'area'),
      validationTarget: () => find('text-input'),
      submissions: [{ element: submission, capabilities: hiddenInputSubmissionCapabilities }],
      prepareSubmission: () => connected.current()?.prepareSubmission(),
      reset: () => {
        reset()
        // The browser put back the inputs as they were first rendered.
        connected.current()?.refresh()
      },
    })
    provide<RootContext>(rootKey, {
      state,
      parts: {
        register: (element, part) => {
          if (typeof part === 'string') named.set(part, element)
          parts.register(element, part)
        },
        release: (element, part) => {
          if (named.get(part) === element) named.delete(part)
          parts.release(element, part)
        },
      },
      project: (part) => {
        void held.value
        void configuration.value
        return getColorPickerPartProjection(controller, part)
      },
      setFormat: (format) => { connected.current()?.handleEvent({ type: 'set-format', format }) },
    })
    return (): VNodeChild => {
      void held.value
      void configuration.value
      const visual = h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef: connected.setElement,
        ...getColorPickerRootAttributes(controller),
        'data-scope': 'color-picker', 'data-part': 'root',
      }, participation.controlProps.value), { default: () => slots['default']?.(state.value) })
      if (!participation.participating && props.name === undefined && props.form === undefined && !props.required) return visual
      return withSubmission(visual, h('input', {
        ref: (element: unknown) => { submission.value = element instanceof HTMLInputElement ? element : null },
        type: 'hidden', ...submissionProps.value, value: toHex(held.value.value),
      }))
    }
  },
})

export const ColorPickerLabel = /* @__PURE__ */ createStaticPart('Label', 'label', 'label')
export const ColorPickerControl = /* @__PURE__ */ createStaticPart('Control', 'control', 'div')
export const ColorPickerNativeInput = /* @__PURE__ */ createPart('NativeInput', 'native-input', 'input')
export const ColorPickerTextInput = /* @__PURE__ */ createPart('TextInput', 'text-input', 'input')
export const ColorPickerHueSlider = /* @__PURE__ */ createPart('HueSlider', 'hue-slider', 'input')
export const ColorPickerAlphaSlider = /* @__PURE__ */ createPart('AlphaSlider', 'alpha-slider', 'input')
export const ColorPickerAreaSurface = /* @__PURE__ */ createPart('AreaSurface', 'area-surface', 'div')
export const ColorPickerCoordinateInput = /* @__PURE__ */ createCoordinatePart('CoordinateInput', 'coordinate-input', 'number')
export const ColorPickerCoordinateSlider = /* @__PURE__ */ createCoordinatePart('CoordinateSlider', 'coordinate-slider', 'slider')

export const ColorPickerChannelInput = /* @__PURE__ */ defineComponent({
  name: 'SectileColorPickerChannelInput', inheritAttrs: false,
  props: {
    channel: { type: String as PropType<ColorChannel>, required: true },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'input' }, asChild: { type: Boolean, default: false },
  },
  slots: Object as RootSlots,
  setup(props, { attrs, slots }) {
    const { render } = usePart('ColorPickerChannelInput', () => ({ channel: props.channel }))
    return (): VNodeChild => render(props, attrs, slots['default'], () => ({ 'data-part': 'channel-input' }))
  },
})

export const ColorPickerArea = /* @__PURE__ */ defineComponent({
  name: 'SectileColorPickerArea', inheritAttrs: false,
  props: { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false } },
  slots: Object as RootSlots,
  setup(props, { attrs, slots }) {
    const { render } = usePart('ColorPickerArea', () => 'area')
    provide(areaKey, true)
    return (): VNodeChild => render(props, attrs, slots['default'], () => ({ 'data-part': 'area' }))
  },
})

export const ColorPickerAreaThumb = /* @__PURE__ */ defineComponent({
  name: 'SectileColorPickerAreaThumb', inheritAttrs: false,
  props: { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'span' }, asChild: { type: Boolean, default: false } },
  slots: Object as RootSlots,
  setup(props, { attrs, slots }) {
    const { render } = usePart('ColorPickerAreaThumb', () => 'area-thumb')
    return (): VNodeChild => render(props, attrs, slots['default'], ({ cssColor }) => ({
      'data-part': 'area-thumb', style: { backgroundColor: cssColor },
    }))
  },
})

export const ColorPickerSwatch = /* @__PURE__ */ defineComponent({
  name: 'SectileColorPickerSwatch', inheritAttrs: false,
  props: { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'span' }, asChild: { type: Boolean, default: false } },
  slots: Object as RootSlots,
  setup(props, { attrs, slots }) {
    const { render } = usePart('ColorPickerSwatch', () => 'swatch')
    return (): VNodeChild => render(props, attrs, slots['default'], ({ cssColor }) => ({
      'data-part': 'swatch', style: { backgroundColor: cssColor },
    }), ({ 'aria-hidden': hidden, role }, { 'aria-label': label, ...fallbacks }) => {
      // What an adopted child is, or one with a content, the connection finds out from its element.
      if (props.asChild || hidden === true || hidden === 'true') return {}
      if (role === 'img') return { 'aria-label': label }
      return role === undefined && props.as === 'span' && slots['default'] === undefined ? { ...fallbacks, 'aria-label': label } : {}
    })
  },
})

export const ColorPickerValueText = /* @__PURE__ */ defineComponent({
  name: 'SectileColorPickerValueText', inheritAttrs: false,
  props: { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'span' }, asChild: { type: Boolean, default: false } },
  slots: Object as RootSlots,
  setup(props, { attrs, slots }) {
    const { state } = useRoot('ColorPickerValueText')
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, 'data-scope': 'color-picker', 'data-part': 'value-text',
    }), { default: () => slots['default']?.(state.value) ?? state.value.text })
  },
})

/** Shows the color in another format, which changes no color and so stays possible in one that is only read. */
export const ColorPickerFormatTrigger = /* @__PURE__ */ defineComponent({
  name: 'SectileColorPickerFormatTrigger', inheritAttrs: false,
  props: {
    format: { type: String as PropType<ColorFormat>, required: true },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false },
  },
  slots: Object as RootSlots,
  setup(props, { attrs, slots }) {
    const root = useRoot('ColorPickerFormatTrigger')
    return (): VNodeChild => {
      const { format, disabled } = root.state.value, active = format === props.format
      return h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, type: props.as === 'button' ? 'button' : undefined,
        ...triggerDisabledAttributes(disabled), 'aria-pressed': String(active),
        'data-scope': 'color-picker', 'data-part': 'format-trigger', 'data-state': active ? 'active' : 'inactive',
        onClick: (event: MouseEvent) => { if (!event.defaultPrevented) root.setFormat(props.format) },
      }), { default: () => slots['default']?.(root.state.value) })
    }
  },
})

/** A part that shows nothing of the color by itself. */
function createStaticPart(name: string, part: string, as: PrimitiveAs) {
  return defineComponent({
    name: `SectileColorPicker${name}`, inheritAttrs: false,
    props: { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: as }, asChild: { type: Boolean, default: false } },
    slots: Object as RootSlots,
    setup(props, { attrs, slots }) {
      const { state } = useRoot(`ColorPicker${name}`)
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, 'data-scope': 'color-picker', 'data-part': part,
      }), { default: () => slots['default']?.(state.value) })
    },
  })
}

function createPart(name: string, part: Extract<ColorPickerPart, string>, as: PrimitiveAs) {
  return defineComponent({
    name: `SectileColorPicker${name}`, inheritAttrs: false,
    props: { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: as }, asChild: { type: Boolean, default: false } },
    slots: Object as RootSlots,
    setup(props, { attrs, slots }) {
      const { render } = usePart(`ColorPicker${name}`, () => part)
      return (): VNodeChild => render(props, attrs, slots['default'], () => ({ 'data-part': part }))
    },
  })
}

function createCoordinatePart(name: string, dataPart: string, control: 'number' | 'slider') {
  return defineComponent({
    name: `SectileColorPicker${name}`, inheritAttrs: false,
    props: {
      format: { type: String as PropType<ColorModel>, required: true }, coordinate: { type: String as PropType<ColorCoordinate>, required: true },
      as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'input' }, asChild: { type: Boolean, default: false },
    },
    slots: Object as RootSlots,
    setup(props, { attrs, slots }) {
      const inArea = inject(areaKey, false)
      const { render } = usePart(`ColorPicker${name}`, () => {
        const { format, coordinate } = props
        // In an area these two sliders are its dimensions, which share its place and its keys.
        if (inArea && control === 'slider' && format === 'hsv') {
          if (coordinate === 'saturation') return 'area-saturation'
          if (coordinate === 'value') return 'area-brightness'
        }
        return { format, coordinate, control }
      })
      return (): VNodeChild => render(props, attrs, slots['default'], ({ cssColor }) => ({
        'data-part': dataPart, 'data-format': props.format, 'data-coordinate': props.coordinate,
        style: { '--sectile-color-coordinate-color': cssColor },
      }))
    },
  })
}

/** Renders a part as its connection shows it, and makes its element known to that connection. */
function usePart(name: string, toPart: () => ColorPickerPart) {
  const root = useRoot(name), part = computed(toPart), elementRef = useItemElement<ColorPickerPart>(() => part.value, root.parts)
  // In a browser the value of an input belongs to the connection, which also knows what is being typed.
  const renderServerValue = inject(ssrContextKey, undefined) !== undefined
  return {
    render: (
      props: { readonly as: PrimitiveAs; readonly asChild: boolean }, attrs: Attributes, slot: RootSlot,
      own: (state: ColorPickerRootSlotProps) => Attributes,
      describe: (attributes: Attributes, fallbacks: ColorPickerPartProjection['fallbacks']) => Readonly<Record<string, string | undefined>> =
        (_attributes, fallbacks) => fallbacks,
    ): VNodeChild => {
      const { attributes, fallbacks, value, style } = root.project(part.value)
      return renderDescribedPart(props, mergeProps(attrs, attributes, { style: { ...style } }, own(root.state.value), {
        elementRef, 'data-scope': 'color-picker', ...(renderServerValue && value !== undefined ? { value } : {}),
      }), slot === undefined ? undefined : { default: () => slot(root.state.value) }, (merged) => describe(merged, fallbacks))
    },
  }
}

function useRoot(part: string): RootContext {
  const root = inject<RootContext>(rootKey)
  if (root === undefined) throw new TypeError(`${part} must be used inside ColorPickerRoot.`)
  return root
}

function isShape(part: ColorPickerPart): part is ColorPickerShapePart {
  return part === 'swatch' || part === 'area' || part === 'area-surface' || part === 'area-thumb'
}

function toHex(value: ColorValue): string { return unwrap(formatColorValue(value)) }
