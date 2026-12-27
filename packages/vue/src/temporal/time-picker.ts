import {
  computed, defineComponent, h, inject, mergeProps, onBeforeUnmount, provide, shallowRef, watch,
  type ComputedRef, type DefineSetupFnComponent,
  type EmitsToProps, type PropType, type PublicProps, type SlotsType, type VNodeChild,
} from 'vue'
import { unwrap } from '@sectile/core/result'
import {
  createTimePicker, type TimePicker as ChoiceModel, type TimePickerChoice,
  type TimePickerColumn as ChoiceColumn, type TimePickerState,
} from '@sectile/temporal/time-picker'
import type {
  TimeFieldControlledValues, TimeFieldFormat, TimeFieldFormatPart, TimeFieldPolicies, TimeFieldPrecision, TimeFieldState, TimeValue,
} from '@sectile/temporal/time-field'
import {
  connectTimeField, createTimeFieldController, getTimeFieldInputAttributes,
  type TimeFieldConfiguration, type TimeFieldConnection, type TimeFieldController,
} from '@sectile/dom/temporal/time-field'
import { createTimePickerPopup, type LayerCloseReason, type PopupOpenChangeRequestDetails, type TimePickerPopupOptions } from '@sectile/dom/temporal/time-picker'
import { createComponentHandle } from '../component-handle.js'
import { provideFormBoundary } from '../form/form.context.js'
import { useFormMetadataPresence } from '../form/control.js'
import { useHostActive } from '../host-provider.js'
import { sameIDs } from '../internal/collection.js'
import { ownedValue, useOwnedControl, type OwnedControl } from '../internal/composite-control.js'
import { ListboxRoot, ListboxItem, type ListboxItemSlotProps, type ListboxRootSlotProps } from '../listbox.js'
import { anchoredPopupProps } from '../internal/position-options.js'
import { useOverlayRoot, type OverlayRootEmit, type OverlayRootProps } from '../overlay/overlay-root.js'
import { choicePopupEmits, type ChoicePopupOpenChangeRequestHandler, type ChoicePopupRootProps } from '../overlay/popup-choice.js'
import { createPopupParts, type PopupComponentConfig, type PopupPartProps, type PopupParts, type PopupPortalProps, type SwitchingPopupRootSlotProps } from '../overlay/popup.js'
import { swipeToDismiss } from '@sectile/dom/placement'
import { createSheet, sheetProps, type SheetRootProps } from '../overlay/sheet.js'
import { createHandlePart, type PopupPartComponent } from '../overlay/surface-parts.js'
import { Primitive, type PrimitiveAs } from '../primitive.js'
import { useTimeStyle } from './internal/editing-format.js'
import { useFieldConfiguration, useSegmentInput, type SegmentInput } from './internal/segment-field.js'

export type TimePickerPart = TimeFieldFormatPart
export type TimePickerColumnState = ChoiceColumn
export type { TimeValue, TimePickerChoice }
export type TimePickerPartProps = PopupPartProps
export type TimePickerPortalProps = PopupPortalProps
export type TimePickerOpenChangeRequestHandler = ChoicePopupOpenChangeRequestHandler
/** The popup starts at the edge of its anchor, is modal only as a sheet, and is unmounted while closed unless `unmountOnExit` is false. */
export interface TimePickerRootProps extends ChoicePopupRootProps, SheetRootProps {
  /** Names the group and the popup. */
  readonly label?: string
  readonly modelValue?: TimeValue | null
  readonly defaultValue?: TimeValue | null
  readonly policies?: TimeFieldPolicies
  readonly precision?: TimeFieldPrecision
  readonly format?: TimeFieldFormat
  readonly name?: string | undefined
  readonly form?: string | undefined
  readonly disabled?: boolean | undefined
  readonly readonly?: boolean | undefined
  readonly required?: boolean | undefined
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export interface TimePickerExpose {
  readonly element: HTMLInputElement | null
  focus(options?: FocusOptions): void
  select(): void
  /** Asks the picker popup to close; `openChangeRequest` reports `reason`, which defaults to `'programmatic'`. */
  requestClose(reason?: LayerCloseReason): void
  selectChoice(part: TimePickerPart, choice: number): boolean
}
export interface TimePickerRootSlotProps extends Omit<SwitchingPopupRootSlotProps, 'disabled'> {
  readonly value: TimeValue | null
  readonly parts: readonly TimePickerPart[]
  readonly disabled: boolean
  readonly readonly: boolean
  readonly required: boolean
  readonly composing: boolean
  readonly selectChoice: TimePickerExpose['selectChoice']
}
export type TimePickerRootSlots = { default: (state: TimePickerRootSlotProps) => VNodeChild }
export type TimePickerRootEmits = {
  'update:modelValue': [value: TimeValue | null]
  'update:open': [open: boolean]
  openChangeRequest: [details: PopupOpenChangeRequestDetails]
  afterClose: []
}
export interface TimePickerInputProps { readonly label?: string }
export type TimePickerInputExpose = Pick<TimePickerExpose, 'element' | 'focus' | 'select'>
export interface TimePickerContentSlotProps {
  readonly value: TimeValue | null
  readonly columns: readonly TimePickerColumnState[]
  readonly disabled: boolean
  readonly readonly: boolean
  readonly composing: boolean
}
export type TimePickerContentSlots = { default: (state: TimePickerContentSlotProps) => VNodeChild }
export interface TimePickerColumnProps extends TimePickerPartProps {
  readonly part: TimePickerPart
  readonly label: string
  /** IDs of currently rendered choices; selection still uses the full column. */
  readonly renderedChoices?: readonly number[] | undefined
  /** Leaves disabled choices out of the slot and treats only enabled choices as rendered. */
  readonly hideDisabled?: boolean
  /** The choice where the person is, for `v-model:highlighted-value`, or null for none. */
  readonly highlightedValue?: number | null
  /** The choice where the person starts, or null for none. By default that is the chosen one, or the first one. */
  readonly defaultHighlightedValue?: number | null
}
export interface TimePickerColumnSlotProps {
  readonly part: TimePickerPart
  readonly choices: readonly TimePickerChoice[]
  readonly selected: number | null
  readonly highlightedValue: number | null
  readonly disabled: boolean
  readonly readonly: boolean
}
export type TimePickerColumnSlots = { default: (state: TimePickerColumnSlotProps) => VNodeChild }
export type TimePickerColumnEmits = { 'update:highlightedValue': [choice: number | null]; activate: [choice: number] }
export interface TimePickerItemProps extends TimePickerPartProps { readonly value: number }
export interface TimePickerItemSlotProps {
  readonly choice: TimePickerChoice
  readonly selected: boolean
  readonly highlighted: boolean
  readonly disabled: boolean
}
export type TimePickerItemSlots = { default: (state: TimePickerItemSlotProps) => VNodeChild }

interface ColumnMetadata {
  readonly part: TimePickerPart
  readonly items: readonly string[]
  readonly textValue: (id: string) => string
}
interface PickerContext {
  readonly value: ComputedRef<TimeValue | null>
  readonly state: ComputedRef<TimePickerState>
  readonly disabled: ComputedRef<boolean>
  readonly readonly: ComputedRef<boolean>
  readonly composing: ComputedRef<boolean>
  readonly field: PickerField
  readonly view: TimePickerExpose
  /** What the application gave the root for the input. */
  inputProps(): Readonly<Record<string, unknown>>
  attach(input: PickerInput): () => void
}
type PickerField = OwnedControl<TimeFieldState, TimeFieldConfiguration, TimeFieldController>
type PickerInput = SegmentInput<TimeFieldConnection>
interface ColumnContext { readonly column: ComputedRef<ChoiceColumn> }
interface LivePicker {
  readonly input: HTMLInputElement | null
  requestClose(reason?: LayerCloseReason): void
  selectChoice(part: TimePickerPart, choice: number): boolean
}
const pickerKey = Symbol('SectileTimePicker')
const columnKey = Symbol('SectileTimePickerColumn')
const timeColumnsKey = Symbol('SectileTimeColumns')
const emptyIDs: readonly string[] = Object.freeze([])

function usePicker(): PickerContext {
  const context = inject<PickerContext | undefined>(pickerKey, undefined)
  if (context === undefined) throw new TypeError('TimePicker parts require TimePickerRoot.')
  return context
}
function projectView(current: () => LivePicker | null): TimePickerExpose {
  return {
    get element() { return current()?.input ?? null },
    focus(options) { current()?.input?.focus(options) },
    select() { current()?.input?.select() },
    requestClose(reason) { current()?.requestClose(reason) },
    selectChoice(part, choice) { return current()?.selectChoice(part, choice) ?? false },
  }
}
function inputView(view: TimePickerExpose): TimePickerInputExpose {
  return { get element() { return view.element }, focus: view.focus, select: view.select }
}
function columnMetadata(columns: ChoiceModel['columns']): readonly ColumnMetadata[] {
  return Object.freeze(columns.map(column => {
    const labels = column.choices.map(choice => choice.label)
    return Object.freeze({ part: column.part, items: Object.freeze(column.choices.map(choice => String(choice.id))),
      textValue: (id: string) => labels[Number(id)] ?? id })
  }))
}
interface TimeColumnsOptions extends Pick<PickerContext, 'state' | 'disabled' | 'readonly' | 'composing'> {
  readonly model: ComputedRef<ChoiceModel | null>
  /** The popup around the columns; each opening starts from the chosen time again. */
  readonly open?: ComputedRef<boolean>
  selectChoice(part: TimePickerPart, choice: number): boolean
}
interface TimeColumnsContext extends Omit<TimeColumnsOptions, 'model'> {
  readonly metadata: ComputedRef<readonly ColumnMetadata[]>
}
export function provideTimePickerColumns(options: TimeColumnsOptions): void {
  const identities = computed(() => options.model.value?.columns)
  provide<TimeColumnsContext>(timeColumnsKey, { ...options, metadata: computed(() => columnMetadata(identities.value ?? [])) })
}
const popupConfig: PopupComponentConfig = {
  scope: 'time-picker', role: 'dialog', modal: false, triggerMode: 'click', positioned: true, sheet: createSheet,
  create: options => createTimePickerPopup(options as TimePickerPopupOptions),
}
const parts = /* @__PURE__ */ createPopupParts(popupConfig)

function createTimePickerRoot() {
  return defineComponent<TimePickerRootProps, TimePickerRootEmits, string, SlotsType<TimePickerRootSlots>>(
    (props, { attrs, slots, emit, expose }) => {
      const active = useHostActive(), explicit = useFormMetadataPresence(), style = useTimeStyle(props)
      const input = shallowRef<PickerInput | null>(null)
      // The field holds the time, with or without an input. A choice takes the place of what is typed there.
      const field: PickerField = useOwnedControl<
        TimeFieldState, TimeFieldConfiguration, Pick<TimeFieldControlledValues, 'value'>, TimeFieldController, TimeFieldConnection
      >({
        configuration: useFieldConfiguration<TimeFieldConfiguration>(props, () => ({
          ...(props.label === undefined ? {} : { label: props.label }), ...style.value,
        })),
        values: {
          value: ownedValue<TimeFieldState, TimeFieldConfiguration, TimeValue | null>({
            name: ['TimePickerRoot', 'modelValue'], initial: props.defaultValue ?? null, read: () => props.modelValue,
            tell: (next) => {
              emit('update:modelValue', next)
              field.awaitAnswer()
            },
          }),
        },
        create: createTimeFieldController,
        connection: () => input.value?.connected.current(),
      })
      const { controller, configuration } = field
      // The choices follow only the rules that the field took.
      const format = computed(() => configuration.value.format)
      const minimum = computed(() => configuration.value.policies?.min), maximum = computed(() => configuration.value.policies?.max)
      const model = computed(() => createTimePicker({
        ...(format.value === undefined ? {} : { format: format.value }),
        ...(minimum.value === undefined ? {} : { min: minimum.value }),
        ...(maximum.value === undefined ? {} : { max: maximum.value }),
      }))
      const value = computed(() => field.state.value.value)
      const composing = computed(() => field.state.value.inputState.composition !== null)
      const disabled = computed(() => !active.value || configuration.value.disabled === true)
      const readonly = computed(() => configuration.value.readOnly === true)
      const state = computed(() => unwrap(model.value.resolve(value.value)))
      const popup = useOverlayRoot({ ...popupConfig, disabled: () => disabled.value }, props as unknown as OverlayRootProps, emit as unknown as OverlayRootEmit)
      parts.provideRoot(popup.context)
      const defaultOpen = props.defaultOpen === true
      const handle = createComponentHandle<LivePicker, TimePickerExpose>(projectView)
      handle.set({
        get input() { return input.value?.input.value ?? null }, requestClose: popup.requestClose,
        selectChoice(part, choice) {
          if (disabled.value || readonly.value || composing.value) return false
          const selected = model.value.select(value.value, part, choice)
          if (!selected.ok) return false
          const event = { type: 'set-value', value: selected.value } as const, connection = input.value?.connected.current()
          return connection === undefined ? controller.handleEvent(event).ok : connection.handleEvent(event)
        },
      })
      expose(handle.view)
      provide<PickerContext>(pickerKey, {
        value, state, disabled, readonly, composing, view: handle.view,
        field: {
          ...field,
          reset() {
            field.reset()
            popup.resetOpen(props.open ?? defaultOpen)
          },
        },
        inputProps: () => Object.fromEntries((['name', 'form'] as const).filter((key) => explicit.value.includes(key)).map((key) => [key, props[key]])),
        attach(shown) {
          if (input.value !== null) throw new TypeError('TimePickerRoot accepts at most one TimePickerInput.')
          input.value = shown
          return () => { if (input.value === shown) input.value = null }
        },
      })
      provideTimePickerColumns({ model, state, disabled, readonly, composing, open: popup.context.open, selectChoice: handle.view.selectChoice })
      onBeforeUnmount(() => { handle.release() })
      return () => h(Primitive, mergeProps(attrs, {
        as: props.as ?? 'div', asChild: props.asChild ?? false, role: 'group', ...(props.label === undefined ? {} : { 'aria-label': props.label }),
        'data-scope': 'time-picker', 'data-part': 'root',
      }), { default: () => slots.default?.({ ...popup.slotProps() as unknown as SwitchingPopupRootSlotProps, value: value.value, parts: model.value.format.order,
        disabled: disabled.value, readonly: readonly.value, required: configuration.value.required === true, composing: composing.value,
        selectChoice: handle.view.selectChoice }) })
    }, {
      name: 'SectileTimePickerRoot', inheritAttrs: false,
      props: {
        ...anchoredPopupProps, ...sheetProps,
        label: { type: String, default: undefined },
        modelValue: { type: Object as PropType<TimeValue | null>, default: undefined },
        defaultValue: { type: Object as PropType<TimeValue | null>, default: null },
        policies: { type: Object as PropType<TimeFieldPolicies>, default: undefined },
        precision: { type: String as PropType<TimeFieldPrecision>, default: 'minute' },
        format: { type: Object as PropType<TimeFieldFormat>, default: undefined },
        name: { type: String as PropType<string | undefined>, default: undefined },
        form: { type: String as PropType<string | undefined>, default: undefined },
        disabled: { type: Boolean, default: undefined }, readonly: { type: Boolean, default: undefined },
        required: { type: Boolean, default: undefined },
        as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
        asChild: { type: Boolean, default: false }, unmountOnExit: { type: Boolean, default: true },
      },
      emits: ['update:modelValue', ...Object.keys(choicePopupEmits) as (keyof typeof choicePopupEmits)[]],
    },
  )
}
const Root = /* @__PURE__ */ createTimePickerRoot()
type RootProps = TimePickerRootProps & PublicProps & EmitsToProps<TimePickerRootEmits>
type RootInstance = InstanceType<DefineSetupFnComponent<TimePickerRootProps, TimePickerRootEmits, SlotsType<TimePickerRootSlots>>> & TimePickerExpose
export const TimePickerRoot: new (props: RootProps) => Omit<RootInstance, '$props'> & { readonly $props: RootProps } = Root as unknown as new (props: RootProps) => Omit<RootInstance, '$props'> & { readonly $props: RootProps }

/** The input itself. A name of the root reaches it as if the application had written it there, so that it wins over a FormField. */
const FieldInput = /* @__PURE__ */ defineComponent<TimePickerInputProps>(
  (props, { attrs }) => {
    const context = usePicker()
    const shown: PickerInput = useSegmentInput<TimeValue, TimeFieldConfiguration, TimeFieldController, TimeFieldConnection>(
      { scope: 'time-field', connect: connectTimeField, getAttributes: getTimeFieldInputAttributes }, () => context.field,
    )
    onBeforeUnmount(context.attach(shown))
    return () => shown.render(attrs, props.label === undefined ? {} : { 'aria-label': props.label })
  }, { name: 'SectileTimePickerFieldInput', inheritAttrs: false, props: { label: { type: String, default: undefined } } },
)
const Input = /* @__PURE__ */ defineComponent<TimePickerInputProps>(
  (props, { attrs, expose }) => {
    const context = usePicker()
    expose(inputView(context.view))
    return () => h(FieldInput, mergeProps(attrs, context.inputProps(), props.label === undefined ? {} : { label: props.label }))
  }, { name: 'SectileTimePickerInput', inheritAttrs: false, props: { label: { type: String, default: undefined } } },
)
type InputInstance = InstanceType<DefineSetupFnComponent<TimePickerInputProps>> & TimePickerInputExpose
export const TimePickerInput: new (props: TimePickerInputProps & PublicProps) => Omit<InputInstance, '$props'> & { readonly $props: TimePickerInputProps & PublicProps } = Input as unknown as new (props: TimePickerInputProps & PublicProps) => Omit<InputInstance, '$props'> & { readonly $props: TimePickerInputProps & PublicProps }

export const TimePickerContent = /* @__PURE__ */ defineComponent<TimePickerPartProps, {}, string, SlotsType<TimePickerContentSlots>>(
  (props, { attrs, slots }) => {
    const context = usePicker()
    provideFormBoundary()
    return () => h(parts.Content, mergeProps(attrs, { ...props }), {
      default: () => slots.default?.({ value: context.value.value, columns: context.state.value.columns,
        disabled: context.disabled.value, readonly: context.readonly.value, composing: context.composing.value }),
    })
  }, { name: 'SectileTimePickerContent', inheritAttrs: false, props: {
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
    asChild: { type: Boolean, default: false },
  } },
)

export const TimePickerColumn = /* @__PURE__ */ defineComponent<TimePickerColumnProps, TimePickerColumnEmits, string, SlotsType<TimePickerColumnSlots>>(
  (props, { attrs, slots, emit }) => {
    const context = inject<TimeColumnsContext>(timeColumnsKey)
    if (context === undefined) throw new TypeError('TimePickerColumn requires a time choice group.')
    provideFormBoundary()
    const column = computed(() => {
      const found = context.state.value.columns.find(current => current.part === props.part)
      if (found === undefined) throw new TypeError('TimePickerColumn part must be visible in the current format.')
      return found
    })
    const metadata = computed(() => context.metadata.value.find(current => current.part === props.part)!)
    const disabledItems = computed<readonly string[]>((previous) => {
      const next = column.value.choices.filter(choice => choice.disabled).map(choice => String(choice.id))
      return previous !== undefined && sameIDs(previous, next) ? previous : next.length === 0 ? emptyIDs : next
    })
    const shownChoices = computed(() => props.hideDisabled ? column.value.choices.filter(choice => !choice.disabled) : column.value.choices)
    const renderedItems = computed<readonly string[] | undefined>((previous) => {
      const next = props.renderedChoices?.map(String) ?? (props.hideDisabled ? shownChoices.value.map(choice => String(choice.id)) : undefined)
      return previous !== undefined && next !== undefined && sameIDs(previous, next) ? previous : next
    })
    provide<ColumnContext>(columnKey, { column })
    const listbox = shallowRef<{ resetHighlight(): void }>()
    watch(() => context.open?.value, (open) => { if (open === true) listbox.value?.resetHighlight() }, { flush: 'post' })
    return () => h(ListboxRoot, { ...attrs, ref: listbox,
      items: metadata.value.items, textValue: metadata.value.textValue, disabledItems: disabledItems.value, renderedItems: renderedItems.value,
      modelValue: column.value.selected === null ? '' : String(column.value.selected),
      ...(props.highlightedValue === undefined ? {} : { highlightedValue: toID(props.highlightedValue) }),
      ...(props.defaultHighlightedValue === undefined ? {} : { defaultHighlightedValue: toID(props.defaultHighlightedValue) }),
      disabled: context.disabled.value, readonly: context.readonly.value || context.composing.value,
      // A time part has no empty choice to clear to; Escape reaches the enclosing picker popup.
      clearOnEscape: false,
      as: props.as ?? 'div', asChild: props.asChild ?? false, ...(props.label === undefined ? {} : { 'aria-label': props.label }),
      'data-scope': 'time-picker', 'data-part': 'column', 'data-time-part': props.part,
      'onUpdate:highlightedValue': (id: string | null) => emit('update:highlightedValue', id === null ? null : Number(id)),
      onActivate: (id: string) => { if (context.selectChoice(props.part, Number(id))) emit('activate', Number(id)) },
    }, { default: (state: ListboxRootSlotProps) => slots.default?.({
      part: props.part, choices: shownChoices.value, selected: column.value.selected,
      highlightedValue: state.highlightedValue === null ? null : Number(state.highlightedValue),
      disabled: state.disabled, readonly: state.readonly,
    }) })
  }, { name: 'SectileTimePickerColumn', inheritAttrs: false, props: {
    part: { type: String as PropType<TimePickerPart>, required: true }, label: { type: String, required: true },
    renderedChoices: { type: Array as PropType<readonly number[] | undefined>, default: undefined },
    hideDisabled: { type: Boolean, default: false },
    highlightedValue: { type: Number as PropType<number | null>, default: undefined },
    defaultHighlightedValue: { type: Number as PropType<number | null>, default: undefined },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
    asChild: { type: Boolean, default: false },
  }, emits: ['update:highlightedValue', 'activate'] },
)

function toID(choice: number | null): string | null { return choice === null ? null : String(choice) }

export const TimePickerItem = /* @__PURE__ */ defineComponent<TimePickerItemProps, {}, string, SlotsType<TimePickerItemSlots>>(
  (props, { attrs, slots }) => {
    const context = inject<ColumnContext | undefined>(columnKey, undefined)
    if (context === undefined) throw new TypeError('TimePickerItem requires TimePickerColumn.')
    return () => {
      const choice = context.column.value.choices[props.value]
      if (choice === undefined) throw new TypeError('TimePickerItem value must be a choice ID from its column.')
      return h(ListboxItem, { ...attrs, value: String(choice.id), as: props.as ?? 'div', asChild: props.asChild ?? false,
        'data-scope': 'time-picker', 'data-part': 'item' }, {
        default: (state: ListboxItemSlotProps) => slots.default?.({ choice, selected: state.selected,
          highlighted: state.highlighted, disabled: state.disabled }) ?? choice.label,
      })
    }
  }, { name: 'SectileTimePickerItem', inheritAttrs: false, props: {
    value: { type: Number, required: true },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
    asChild: { type: Boolean, default: false },
  } },
)

// Named types keep the declarations from spelling out each part.
export const TimePickerTrigger: PopupParts['Trigger'] = parts.Trigger
export const TimePickerAnchor: PopupParts['Anchor'] = parts.Anchor
export const TimePickerPortal: PopupParts['Portal'] = parts.Portal
/** The backdrop of the popup while it is a sheet; otherwise it renders nothing. */
export const TimePickerOverlay: PopupParts['Overlay'] = parts.Overlay
/** The grip of the popup while it is a sheet. While it is mounted, swiping that sheet down closes it. */
export const TimePickerHandle: PopupPartComponent = /* @__PURE__ */ createHandlePart('SectileTimePickerHandle', (part) => parts.useRoot(part), swipeToDismiss)
export const TimePickerTitle: PopupParts['Title'] = parts.Title
export const TimePickerDescription: PopupParts['Description'] = parts.Description
export const TimePickerClose: PopupParts['Close'] = parts.Close
