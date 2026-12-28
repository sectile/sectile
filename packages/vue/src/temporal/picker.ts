/** The root and the parts that all kinds of pickers and calendars share. What a kind adds to them is its capability. */
import {
  Fragment, computed, defineComponent, h, inject, mergeProps, onMounted, onUpdated, provide, shallowReactive, shallowRef, ssrContextKey, watch,
  type AllowedComponentProps, type Component, type ComponentCustomProps, type ComputedRef, type DefineSetupFnComponent, type InjectionKey,
  type PropType, type Ref, type ShallowRef, type SlotsType, type VNodeChild, type VNodeProps,
} from 'vue'
import type { DOMLayerPresentationSnapshot } from '@sectile/dom/dialog'
import type { FormControlMessages } from '@sectile/dom/form/messages'
import { holdsFocus } from '@sectile/dom/interaction'
import { swipeToDismiss } from '@sectile/dom/placement'
import {
  getCalendarCellAttributes, getCalendarGridAttributes, type CalendarCellUnit, type CalendarPolicies,
} from '@sectile/dom/temporal/calendar'
import { formatDateValue, type DateFieldFormat, type DateRange, type DateValue } from '@sectile/dom/temporal/date-field'
import type { CalendarMonthValue, CalendarViewMode, DatePickerOptions, PopupOpenChangeRequestDetails } from '@sectile/dom/temporal/date-picker'
import type { DateRangePickerOptions } from '@sectile/dom/temporal/date-range-picker'
import type { DateTimeRange, DateTimeValue } from '@sectile/dom/temporal/date-time-field'
import type { DateTimePickerOptions } from '@sectile/dom/temporal/date-time-picker'
import type { DateTimeRangePickerOptions } from '@sectile/dom/temporal/date-time-range-picker'
import { prepareInputs } from '@sectile/dom/text'
import { createCalendarMonth, createCalendarWeek, createCalendarYear, findCalendarPeriodTarget, type CalendarPlace } from '@sectile/temporal/calendar'
import { compareDateValues as compare } from '@sectile/temporal/date-field'
import type { DateTimeFieldFormat } from '@sectile/temporal/date-time-field'
import type { TimeChoiceInterval } from '@sectile/temporal/date-time-picker'
import type { TimeFieldPrecision, TimeValue } from '@sectile/temporal/time-field'
import {
  hiddenInputSubmissionCapabilities, useCompositeFormControl, useFormSubmissionDefaults, useFormSubmissionMetadata, useFormSubmissionProps,
  visitFormComponents, type FormControlParticipation, type FormSubmissionRegistration,
} from '../form/control.js'
import { joinDescriptions } from '../internal/descriptions.js'
import { HostPortal } from '../host-provider.js'
import { visuallyHiddenInputStyle } from '../input/native-input.js'
import { anchorElementOf } from '../internal/anchor-element.js'
import { expect } from '../internal/collection.js'
import { ownedValue, useOwnedControl, type OwnedControl, type OwnedValue } from '../internal/composite-control.js'
import { useConnectedElement, useConnectedElements, useItemElement } from '../internal/element-connection.js'
import { triggerDisabledAttributes } from '../internal/part-contract.js'
import { useNextTickTask } from '../internal/scheduled-task.js'
import { overlayTriggerAttributes, type OverlayContext, type OverlayRootEmit, type OverlayRootProps } from '../overlay/overlay-root.js'
import type { ChoicePopupRootExpose, ChoicePopupRootProps } from '../overlay/popup-choice.js'
import type { SheetRootProps, SheetRootSlotProps } from '../overlay/sheet.js'
import { createClosePart, createHandlePart, createOverlayPart, type PopupPartComponent } from '../overlay/surface-parts.js'
import { Primitive, type PrimitiveAs } from '../primitive.js'
import type { PickerPopupBinding } from './internal/picker-popup.js'
import { useInlinePicker, type PickerCellPlace, type PickerSurface, type PickerSurfaceFamily } from './internal/picker-surface.js'
import { useCalendarDay } from './internal/reference-date.js'
import { useFieldConfiguration } from './internal/segment-field.js'
import type {
  PickerCalendarState, PickerConnection, PickerController, PickerEndpoint, PickerEvent, PickerFamilyCapability, PickerField, PickerInputPart,
  PickerRangeInputs, PickerState, PickerValue,
} from './temporal.capability.js'
export type {
  ChoicePopupOpenChangeRequestHandler as PickerOpenChangeRequestHandler, ChoicePopupRootExpose as PickerRootExpose,
} from '../overlay/popup-choice.js'
export type { SheetRootSlotProps } from '../overlay/sheet.js'
export type { PickerInputPart, PickerValue } from './temporal.capability.js'

export interface PickerPopupRootProps extends ChoicePopupRootProps, SheetRootProps {}

export type PickerKind = 'calendar' | 'date' | 'date-range' | 'date-time' | 'date-time-range'
export type PickerValueFor<Kind extends PickerKind> =
  Kind extends 'calendar' | 'date' ? DateValue | null
    : Kind extends 'date-range' ? DateRange | null
      : Kind extends 'date-time' ? DateTimeValue | null
        : DateTimeRange | null
export type PickerPoliciesFor<Kind extends PickerKind> =
  Kind extends 'calendar' ? CalendarPolicies
    : Kind extends 'date' ? NonNullable<DatePickerOptions['policies']>
      : Kind extends 'date-range' ? NonNullable<DateRangePickerOptions['policies']>
        : Kind extends 'date-time' ? NonNullable<DateTimePickerOptions['policies']>
          : NonNullable<DateTimeRangePickerOptions['policies']>
export type PickerNavigationUnit = 'week' | 'month' | 'year'
export interface PickerYearValue { readonly year: number }
export interface PickerRootSlotProps<Value extends PickerValue = PickerValue> { readonly value: Value; readonly highlightedValue: DateValue; readonly open: boolean; readonly dates: readonly (readonly DateValue[])[]; readonly months: readonly (readonly CalendarMonthValue[])[]; readonly years: readonly (readonly PickerYearValue[])[]; readonly view: { readonly year: number; readonly month: number }; readonly viewMode: CalendarViewMode; readonly disabled: boolean; readonly: boolean
  /** Shows the week, the month or the months of a year, as a view trigger does. */
  readonly setViewMode: (value: CalendarViewMode) => void
  /** Shows a day, or a month or a year when less is named, and highlights the nearest day there that can be picked. */
  readonly browseTo: (place: CalendarPlace) => void
}
export interface PickerContentSlotProps<Value extends PickerValue = PickerValue> extends PickerRootSlotProps<Value> {
  readonly presentation: DOMLayerPresentationSnapshot | undefined
}
export interface RangePickerRootSlotProps<Value extends DateRange | DateTimeRange | null> extends PickerRootSlotProps<Value> {
  readonly rangeAnchor: DateValue | null
}
/** The time a date-time picker holds, also before a day is chosen. */
export interface DateTimePickerTimeSlotProps { readonly time: TimeValue }
/** The times a date-time range picker holds, also before the days are chosen. */
export interface DateTimeRangePickerTimeSlotProps { readonly startTime: TimeValue; readonly endTime: TimeValue }
export interface RangePickerContentSlotProps<Value extends DateRange | DateTimeRange | null> extends PickerContentSlotProps<Value> {
  readonly rangeAnchor: DateValue | null
}
type RootSlotFor<Kind extends PickerKind> = (Kind extends 'date-range' | 'date-time-range'
  ? RangePickerRootSlotProps<PickerValueFor<Kind>> : PickerRootSlotProps<PickerValueFor<Kind>>)
  & (Kind extends 'date-time' ? DateTimePickerTimeSlotProps : Kind extends 'date-time-range' ? DateTimeRangePickerTimeSlotProps : unknown)
type ContentSlotFor<Kind extends PickerKind> = Kind extends 'date-range' | 'date-time-range'
  ? RangePickerContentSlotProps<PickerValueFor<Kind>> : PickerContentSlotProps<PickerValueFor<Kind>>
export interface PickerCellSlotProps { readonly value: DateValue; readonly selected: boolean; readonly inRange: boolean; readonly highlighted: boolean; readonly current: boolean; readonly disabled: boolean; readonly outsideMonth: boolean }
export interface PickerMonthCellSlotProps { readonly value: CalendarMonthValue; readonly selected: boolean; readonly inRange: boolean; readonly highlighted: boolean; readonly current: boolean; readonly disabled: boolean }
export interface PickerYearCellSlotProps { readonly value: PickerYearValue; readonly selected: boolean; readonly inRange: boolean; readonly highlighted: boolean; readonly current: boolean; readonly disabled: boolean }
export interface PickerPartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface PickerPortalProps { readonly to?: string | HTMLElement; readonly disabled?: boolean; readonly defer?: boolean }

export interface PickerRootConfig {
  readonly dateFormat?: boolean
  readonly dateTimeFormat?: boolean
  /** Opens the calendar from the field; without it the calendar is part of the page. */
  readonly popup?: PickerPopupBinding
  readonly scope?: string
  readonly granularity?: 'day' | 'month' | 'year'
  readonly defaultView?: CalendarViewMode
  /** Declares an `inline` prop, so the same root is a popup picker or an always-presented calendar. */
  readonly inlinable?: boolean
  readonly formLayout?: { inspect(children: VNodeChild): number; includes(layout: number, part: PickerInputPart): boolean }
}

export interface DateTimePickerPresentationProps {
  readonly precision?: TimeFieldPrecision
  readonly format?: DateTimeFieldFormat
}

export interface PickerRootRuntimeProps<Value extends PickerValue = PickerValue, Policies = Readonly<Record<string, unknown>>> {
  readonly modelValue?: Value
  readonly defaultValue?: Value
  readonly highlightedValue?: DateValue
  readonly defaultHighlightedValue?: DateValue
  readonly referenceDate?: DateValue
  readonly defaultView?: CalendarViewMode
  readonly disabled?: boolean
  readonly?: boolean
  readonly required?: boolean
  readonly label?: string
  readonly policies?: Policies
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

interface ResolvedPickerRootProps<Kind extends PickerKind> {
  readonly format?: DateFieldFormat | DateTimeFieldFormat
  readonly precision?: TimeFieldPrecision
  readonly modelValue?: PickerValueFor<Kind>
  readonly defaultValue: PickerValueFor<Kind>
  /** Undefined on a calendar that is part of the page, like the other popup props. */
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly highlightedValue?: DateValue
  readonly defaultHighlightedValue?: DateValue
  readonly referenceDate?: DateValue
  readonly defaultView: CalendarViewMode
  readonly browsePeriods?: boolean
  readonly inline?: boolean
  readonly disabled: boolean
  readonly readonly: boolean
  readonly required: boolean
  readonly label?: string
  readonly policies?: PickerPoliciesFor<Kind>
  readonly as: PrimitiveAs
  readonly asChild: boolean
}

export type PickerRootPublicProps<Kind extends PickerKind> =
  PickerRootRuntimeProps<PickerValueFor<Kind>, PickerPoliciesFor<Kind>>
  & VNodeProps
  & AllowedComponentProps
  & ComponentCustomProps
  & {
    readonly 'onUpdate:modelValue'?: (value: PickerValueFor<Kind>) => unknown
    readonly 'onUpdate:highlightedValue'?: (value: DateValue) => unknown
  }

interface PickerPopupPublicProps extends PickerPopupRootProps {
  readonly 'onUpdate:open'?: (value: boolean) => unknown
  readonly onOpenChangeRequest?: (details: PopupOpenChangeRequestDetails) => unknown
  readonly onAfterClose?: () => unknown
}

/** A calendar that is part of the page. */
export interface CalendarRootComponent<Kind extends PickerKind> {
  new (props: PickerRootPublicProps<Kind>): {
    $props: PickerRootPublicProps<Kind>
    $slots: { default?: (props: RootSlotFor<Kind>) => VNodeChild }
  }
}

export interface PickerRootComponent<Kind extends PickerKind, ExtraProps extends object = {}> {
  new (props: PickerRootPublicProps<Kind> & PickerPopupPublicProps & ExtraProps): {
    $props: PickerRootPublicProps<Kind> & PickerPopupPublicProps & ExtraProps
    $slots: { default?: (props: RootSlotFor<Kind> & SheetRootSlotProps) => VNodeChild }
  } & ChoicePopupRootExpose
}

export type PickerRootPartPublicProps =
  PickerPartProps
  & VNodeProps
  & AllowedComponentProps
  & ComponentCustomProps

export interface PickerRootPartComponent<Kind extends PickerKind> {
  new (props: PickerRootPartPublicProps): {
    $props: PickerRootPartPublicProps
    $slots: { default?: (props: PickerRootSlotProps<PickerValueFor<Kind>>) => VNodeChild }
  }
}
export interface PickerContentPartComponent<Kind extends PickerKind> {
  new (props: PickerRootPartPublicProps): {
    $props: PickerRootPartPublicProps
    $slots: { default?: (props: ContentSlotFor<Kind>) => VNodeChild }
  }
}

/** What the control works with, apart from the values that change. */
interface PickerConfiguration {
  readonly disabled: boolean
  readonly readOnly: boolean
  readonly required: boolean
  readonly label?: string
  readonly policies?: object
}

interface PickerValues {
  value: PickerValue
  highlightedValue: DateValue
  open: boolean
}

type PickerPart = 'anchor' | 'content' | 'grid' | 'trigger'

/** An input that is rendered now. */
interface ShownInput {
  readonly element: HTMLInputElement
  readonly field: PickerField
  /** Lets a person only read this input. */
  readonly readOnly: boolean
  /** Writes its text anew. The inputs of a range have one connection together. */
  readonly reconnect?: (() => void) | undefined
}

interface PickerTimeChoiceSource { readonly value: TimeValue | null; readonly interval: TimeChoiceInterval; readonly composing: boolean }

interface Context {
  readonly kind: PickerKind
  readonly scope: string
  readonly surface: PickerSurface
  readonly active: Readonly<Ref<boolean>>
  readonly state: ComputedRef<PickerRootSlotProps>
  readonly rangeAnchor: ComputedRef<DateValue | null>
  readonly today: ComputedRef<DateValue | null>
  readonly configuration: Readonly<ShallowRef<PickerConfiguration>>
  /** What the field around the picker says of it. */
  readonly controlProps: FormControlParticipation['controlProps']
  readonly message: FormControlMessages
  /** The control. What is computed from it follows it. */
  read(): PickerController
  field(part: PickerInputPart): PickerField
  isSubmission(part: PickerInputPart): boolean
  register(part: PickerPart, node: unknown): void
  showInput(part: PickerInputPart, input: ShownInput): void
  hideInput(part: PickerInputPart, input: ShownInput): void
  setComposing(part: PickerInputPart, composing: boolean): void
  readTimeChoices(endpoint?: PickerEndpoint): PickerTimeChoiceSource
  selectTime(value: TimeValue, endpoint?: PickerEndpoint): boolean
  move(unit: PickerNavigationUnit, direction: -1 | 1): void
  calendarPeriodAvailable(unit: PickerNavigationUnit, direction: -1 | 1): boolean
  /** The policies of a day, which a date-time picker's own bounds also narrow. */
  policies(): CalendarPolicies | undefined
  gridHasFocus(): boolean
}
const key: InjectionKey<Context> = Symbol('SectileDatePickerRoot')
/** Provided to the cells of a list of months, where every day belongs to the month it stands in. */
export const monthListKey: InjectionKey<boolean> = Symbol('SectilePickerMonthList')
const partProps = { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false } }
const buttonProps = { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false } }
const noRows: readonly never[] = Object.freeze([])
const yearsOfPage = 12, yearsOfRow = 4

type PopupPickerRootConfig = PickerRootConfig & { readonly popup: PickerPopupBinding }

export function createPickerRoot<Kind extends PickerKind>(capability: PickerFamilyCapability<Kind>, name: string, config: PopupPickerRootConfig & { readonly dateFormat: true }): PickerRootComponent<Kind, { readonly format?: DateFieldFormat }>
export function createPickerRoot<Kind extends PickerKind>(capability: PickerFamilyCapability<Kind>, name: string, config: PopupPickerRootConfig & { readonly dateTimeFormat: true }): PickerRootComponent<Kind, DateTimePickerPresentationProps>
export function createPickerRoot<Kind extends PickerKind>(capability: PickerFamilyCapability<Kind>, name: string, config: PopupPickerRootConfig & { readonly inlinable: true }): PickerRootComponent<Kind, { readonly inline?: boolean }>
export function createPickerRoot<Kind extends PickerKind>(capability: PickerFamilyCapability<Kind>, name: string, config: PopupPickerRootConfig): PickerRootComponent<Kind>
export function createPickerRoot<Kind extends PickerKind>(capability: PickerFamilyCapability<Kind>, name: string, config?: PickerRootConfig): CalendarRootComponent<Kind>
export function createPickerRoot<Kind extends PickerKind>(capability: PickerFamilyCapability<Kind>, name: string, config: PickerRootConfig = {}): CalendarRootComponent<Kind> | PickerRootComponent<Kind> {
  const { kind, connectRange, times } = capability
  const { popup, formLayout, scope = kind, granularity = 'day', defaultView = granularity === 'day' ? 'month' : 'year' } = config
  // An always-presented calendar has no visible input to carry native validation.
  const compositeConstraint = popup === undefined || granularity !== 'day' || kind === 'calendar' || kind === 'date-range' || kind === 'date-time-range'
  const component = defineComponent({
    __sectileFormLabelMode: 'labelledby',
    name, inheritAttrs: false,
    props: {
      ...(config.dateFormat === true ? { format: { type: Object as PropType<DateFieldFormat>, default: undefined } } : {}),
      ...(config.dateTimeFormat === true ? {
        format: { type: Object as PropType<DateTimeFieldFormat>, default: undefined },
        precision: { type: String as PropType<TimeFieldPrecision>, default: undefined },
      } : {}),
      modelValue: { type: Object as PropType<PickerValueFor<Kind>>, default: undefined }, defaultValue: { type: Object as PropType<PickerValueFor<Kind>>, default: null },
      highlightedValue: { type: Object as PropType<DateValue>, default: undefined }, defaultHighlightedValue: { type: Object as PropType<DateValue>, default: undefined },
      referenceDate: { type: Object as PropType<DateValue>, default: undefined },
      defaultView: { type: String as PropType<CalendarViewMode>, default: defaultView },
      ...(kind === 'calendar' ? { browsePeriods: Boolean } : {}),
      ...(config.inlinable === true ? { inline: { type: Boolean, default: false } } : {}),
      disabled: { type: Boolean, default: false }, readonly: { type: Boolean, default: false }, required: { type: Boolean, default: false },
      label: { type: String, default: undefined }, policies: { type: Object as PropType<PickerPoliciesFor<Kind>>, default: undefined },
      ...popup?.props,
      as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false },
    },
    emits: { 'update:modelValue': (_value: PickerValueFor<Kind>): boolean => true, 'update:highlightedValue': (_value: DateValue): boolean => true,
      ...popup?.emits },
    slots: Object as SlotsType<{ default: (props: RootSlotFor<Kind>) => VNodeChild }>,
    setup(given, { emit: emitEvent, expose, slots }) {
      const props = given as unknown as ResolvedPickerRootProps<Kind>
      const emit = emitEvent as unknown as {
        (event: 'update:modelValue', value: PickerValueFor<Kind>): void
        (event: 'update:highlightedValue', value: DateValue): void
      }
      // An inlinable root reads its `inline` prop once: an always-presented calendar does not turn into a popup later.
      const inline = popup === undefined || props.inline === true
      const start = { value: props.defaultValue as PickerValue, highlightedValue: props.defaultHighlightedValue, open: inline || props.defaultOpen === true }
      const { referenceDate, today, rendered } = useCalendarDay(scope, () => props.referenceDate)
      const style = capability.useStyle?.(props)
      const wanted = useFieldConfiguration<PickerConfiguration>(props, () => ({
        ...(props.label === undefined ? {} : { label: props.label }), ...style?.value,
      }))
      const configuration = inline ? wanted : disabledAfterRender(wanted)

      // Set while the owner's open state is given to the control, and while the control starts anew.
      let passing = false, resetting = false
      const family: PickerSurfaceFamily = {
        scope, connect: capability.connect,
        disabled: () => wanted.value.disabled,
        controller: () => controller,
        passOpen: () => {
          passing = true
          try { control.update() } finally { passing = false }
        },
        takeOpen: (open) => {
          const { state } = controller.getSnapshot(), { highlighted, open: present } = calendarOf(state)
          if (props.open !== undefined || present === open) return
          // This is no answer of the owner, so what it holds stays as the control has it.
          expect(controller.configure(control.configuration.value, {
            ...(value.controlled ? { value: state.value } : {}), ...(highlightedValue.controlled ? { highlightedValue: highlighted } : {}), open,
          }))
        },
      }
      const surface = popup === undefined || inline ? useInlinePicker(family)
        : popup.use(family, props as unknown as OverlayRootProps, emitEvent as unknown as OverlayRootEmit)
      const { active, overlay } = surface
      if (popup !== undefined) expose({ requestClose: surface.requestClose } satisfies ChoicePopupRootExpose)

      const value = ownedValue<PickerState, PickerConfiguration, PickerValue>({
        name: [`${kind}PickerRoot`, 'modelValue'], read: () => props.modelValue, initial: start.value,
        tell: (next) => {
          emit('update:modelValue', next as PickerValueFor<Kind>)
          control.awaitAnswer()
        },
      })
      const highlightedValue = ownedValue<PickerState, PickerConfiguration, DateValue | undefined>({
        name: [`${kind}PickerRoot`, 'highlightedValue'], read: () => props.highlightedValue, initial: start.highlightedValue,
        tell: (next) => { if (!resetting && next !== undefined) emit('update:highlightedValue', next) },
      })
      // The overlay root tells of the open state, and it gives a connected popup the one that its owner holds.
      const open: OwnedValue<PickerState, PickerConfiguration, boolean> = {
        controlled: inline || props.open !== undefined, source: computed(() => inline || props.open), hear: () => {},
        take: ({ state }) => {
          if (inline) return true
          if (props.open === undefined) return state === null ? surface.open.value : undefined
          return state !== null && !passing && surface.connection() !== undefined ? calendarOf(state).open : props.open
        },
      }
      const values = { value, highlightedValue: highlightedValue as OwnedValue<PickerState, PickerConfiguration, DateValue> }
      const control: OwnedControl<PickerState, PickerConfiguration, PickerController> = useOwnedControl<
        PickerState, PickerConfiguration, PickerValues, PickerController, PickerConnection
      >({
        configuration, connection: surface.connection,
        // A calendar is not a thing that opens.
        values: kind === 'calendar' || popup === undefined ? values as typeof values & { readonly open: typeof open } : { ...values, open },
        create: (options) => capability.create({
          ...options, referenceDate: rendered ?? referenceDate.value, defaultViewMode: props.defaultView,
          ...(overlay === undefined ? {} : { onOpenChangeRequest: overlay.openChange.request, onOpenChange: overlay.openChange.change }),
        }),
      })
      const { controller } = control
      const read = (): PickerController => {
        void control.state.value
        void control.configuration.value
        return controller
      }
      const send = (event: PickerEvent): boolean => active.value
        && (surface.connection()?.handleEvent(event) ?? controller.handleEvent(event).ok)

      const calendar = computed(() => calendarOf(control.state.value))
      const highlighted = computed(() => calendar.value.highlighted), viewMode = computed(() => calendar.value.viewMode)
      const view = computed<PickerCalendarState['view']>(previous => keepEqual(previous, calendar.value.view))
      const weekStart = computed(() => read().getWeekStart())
      const dates = computed<PickerRootSlotProps['dates']>(() => viewMode.value === 'week' ? [createCalendarWeek(highlighted.value, weekStart.value)]
        : viewMode.value === 'month' ? createCalendarMonth(view.value, weekStart.value) : noRows)
      // The months of a year are the only cells that a picker of months has.
      const showsMonths = computed(() => viewMode.value === 'year' || (granularity === 'month' && props.defaultView === 'year' && viewMode.value === 'month'))
      const viewYear = computed(() => view.value.year)
      const months = computed<PickerRootSlotProps['months']>(() => showsMonths.value ? createCalendarYear(viewYear.value) : noRows)
      const firstPage = controller.referenceYear - yearsOfPage / 2
      const page = computed(() => Math.floor((highlighted.value.year - firstPage) / yearsOfPage))
      const years = computed(() => yearsFrom(firstPage + page.value * yearsOfPage))
      const setViewMode = (next: CalendarViewMode): void => { send({ type: 'set-view-mode', value: next }) }
      const browseTo = (place: CalendarPlace): void => { send({ type: 'browse-to', value: place }) }
      const state = computed<PickerRootSlotProps>(() => {
        const { disabled, readOnly } = wanted.value
        return Object.freeze({
          value: control.state.value.value, highlightedValue: highlighted.value, open: surface.open.value,
          dates: dates.value, months: months.value, years: years.value, view: view.value, viewMode: viewMode.value,
          disabled, readonly: readOnly, setViewMode, browseTo,
        })
      })
      const rangeAnchor = computed(() => control.state.value.anchor ?? null)
      const slotState = computed(() => {
        const current = withRangeAnchor(kind, state.value, rangeAnchor.value)
        return popup === undefined ? current
          : Object.freeze({ ...current, ...pickerTimes(kind, control.state.value), sheet: overlay?.context.sheet.value === true })
      })

      /** Starts anew from what the owner holds, or from the defaults. The day it goes to is no move of a person. */
      const startAnew = (prepare: () => boolean): void => {
        resetting = true
        try {
          const isOpen = prepare()
          expect(controller.reset({
            value: props.modelValue === undefined ? start.value : props.modelValue, referenceDate: referenceDate.value,
            ...defined({ highlightedValue: props.highlightedValue ?? start.highlightedValue }),
            ...(kind === 'calendar' || popup === undefined ? {} : { open: inline || isOpen }),
          }))
        } finally { resetting = false }
      }
      if (rendered !== null) {
        onMounted(() => {
          // It shows the day of the server's markup, unless a value or somebody chose another one.
          if (control.state.value.value === null && compare(highlighted.value, rendered) === 0 && compare(referenceDate.value, rendered) !== 0) {
            startAnew(() => surface.open.value)
          }
        })
      }

      const elements = new Map<PickerPart, HTMLElement>(), inputs = new Map<PickerInputPart, ShownInput>()
      const composing = shallowReactive(new Set<PickerInputPart>())
      const rangeInputs = shallowRef<PickerRangeInputs>()
      const range = connectRange === undefined ? undefined : useConnectedElements(() => rangeInputs.value, (shown) => connectRange(controller, shown))
      const showRange = (): void => {
        const start = inputs.get('start-input'), end = inputs.get('end-input')
        rangeInputs.value = range === undefined || (start === undefined && end === undefined) ? undefined : {
          ...(start === undefined ? {} : { startInput: start.element }), ...(end === undefined ? {} : { endInput: end.element }),
          startReadOnly: start?.readOnly === true, endReadOnly: end?.readOnly === true, message: participation.message,
        }
      }
      const firstInput = (): HTMLInputElement | null => inputsOf(kind).map(part => inputs.get(part)?.element).find(element => element !== undefined) ?? null
      const semanticTarget = (): HTMLElement | null => (inline ? elements.get('content')
        : elements.get('anchor') ?? firstInput() ?? elements.get('trigger') ?? elements.get('content')) ?? elements.get('grid') ?? null
      const focusTarget = (): HTMLElement | null => {
        if (!active.value) return null
        const first = kind === 'calendar' ? null : firstInput()
        // A calendar and a summary keep their inputs hidden, for the submission alone.
        const input = first?.hidden ? null : first
        return (popup === undefined ? null : input) ?? elements.get('trigger') ?? input ?? elements.get('grid') ?? null
      }
      const constraint = shallowRef<HTMLSelectElement | null>(null)
      const constraintAttributes = useFormSubmissionDefaults({ element: constraint, capabilities: { form: true } })
      const participation = useCompositeFormControl({
        root: semanticTarget,
        focusTarget,
        validationTarget: () => constraint.value ?? semanticTarget(),
        submissions: () => submittedParts(inputs, kind).map(part => pickerSubmission(part, () => inputs.get(part)?.element ?? null)),
        prepareSubmission: () => prepareInputs(inputsOf(kind).map(part => inputs.get(part)?.element)),
        getValue: () => {
          const parts = submittedParts(inputs, kind)
          return parts.length === 0 ? JSON.stringify(controller.getSnapshot().state.value) : parts.map(part => inputs.get(part)!.field.getSubmittedText())
        },
        reset: () => {
          startAnew(() => {
            const isOpen = props.open ?? start.open
            surface.reset(isOpen)
            return isOpen
          })
          // The browser put back the texts as they were first rendered.
          for (const { reconnect } of inputs.values()) reconnect?.()
          range?.reconnect()
        },
      })
      if (participation.participating) {
        // The inputs and the constraint show a new value before the form compares it.
        const refresh = useNextTickTask(() => { if (active.value) participation.refreshValue?.('value') })
        const { state: held } = control
        watch([() => held.value.value, () => held.value.time, () => held.value.startTime, () => held.value.endTime], refresh.schedule)
      }
      const syncConstraintForm = (): void => {
        if (constraint.value === null) return
        const form = firstInput()?.getAttribute('form') ?? constraintAttributes.value['form']
        if (typeof form === 'string') constraint.value.setAttribute('form', form)
        else constraint.value.removeAttribute('form')
      }
      onMounted(syncConstraintForm)
      onUpdated(syncConstraintForm)

      const fields = capability.fields(controller), submissionLayout = shallowRef(0)
      const policies = computed(() => {
        const { policies: rules } = control.configuration.value
        return rules === undefined ? undefined : capability.calendarPolicies?.(rules) ?? rules as CalendarPolicies
      })
      provide(key, {
        kind, scope, surface, active, state, rangeAnchor, today, read,
        configuration: control.configuration, controlProps: participation.controlProps, message: participation.message,
        field: (part) => {
          const create = fields[part]
          if (create === undefined) throw new TypeError(`The ${part} part does not belong to a ${scope} picker.`)
          return create()
        },
        isSubmission: part => formLayout?.includes(submissionLayout.value, part) ?? true,
        register: (part, node) => {
          // The form gives a trigger its focus and its description, which a shape of a drawing takes as well.
          const element = (part === 'trigger' || part === 'anchor' ? anchorElementOf(node) : node instanceof HTMLElement ? node : undefined) as HTMLElement | undefined
          if (elements.get(part) === element) return
          if (element === undefined) elements.delete(part)
          else elements.set(part, element)
          if (part !== 'content') surface.register(part, element)
        },
        showInput: (part, input) => { inputs.set(part, input); showRange() },
        hideInput: (part, input) => {
          if (inputs.get(part) !== input) return
          inputs.delete(part)
          composing.delete(part)
          showRange()
        },
        setComposing: (part, value) => { if (value) composing.add(part); else composing.delete(part) },
        readTimeChoices: (endpoint) => {
          const { value: current } = control.state
          return {
            value: (endpoint === undefined ? current.time : endpoint === 'start' ? current.startTime : current.endTime) ?? null,
            interval: times!.interval(current, control.configuration.value.policies ?? {}, endpoint),
            composing: endpoint === undefined ? composing.has('time-input') || composing.has('date-time-input') : composing.has(`${endpoint}-time-input`),
          }
        },
        selectTime: (value, endpoint) => send(times!.choose(value, endpoint)),
        calendarPeriodAvailable: (unit, direction) => {
          if (!props.browsePeriods) return true
          const target = findCalendarPeriodTarget({ highlighted: highlighted.value, view: view.value }, unit, direction, policies.value)
          return target.ok && target.value !== null
        },
        move: (unit, direction) => {
          const back = direction < 0
          send(props.browsePeriods ? { type: 'browse-period', unit, direction }
            : granularity === 'day' || unit !== 'year' ? `${back ? 'previous' : 'next'}-${unit}`
              : { type: 'navigate-period', unit: granularity, direction: back ? 'previous-page' : 'next-page', referenceYear: controller.referenceYear })
        },
        policies: () => policies.value,
        gridHasFocus: () => { const grid = elements.get('grid'); return grid !== undefined && holdsFocus(grid) },
      })
      return (): VNodeChild => {
        const children: VNodeChild[] = [slots['default']?.(slotState.value as RootSlotFor<Kind>)]
        if (formLayout !== undefined) submissionLayout.value = formLayout.inspect(children)
        if (compositeConstraint) {
          const { disabled, readOnly, required } = control.configuration.value, empty = control.state.value.value === null
          children.push(h('select', {
            ...constraintAttributes.value, ref: constraint, required, disabled: !active.value || disabled || readOnly,
            value: empty ? '' : 'selected', tabindex: -1, 'aria-hidden': 'true', style: visuallyHiddenInputStyle,
            onInvalid: (event: Event) => { event.preventDefault(); focusTarget()?.focus() },
          }, [h('option', { value: '', selected: empty }), h('option', { value: 'selected', selected: !empty })]))
        }
        return h(Fragment as Component, null, children)
      }
    },
  })
  return component as unknown as CalendarRootComponent<Kind>
}

export const PickerTrigger = /* @__PURE__ */ defineComponent({
  name: 'SectilePickerTrigger', inheritAttrs: false, props: buttonProps,
  slots: Object as SlotsType<{ default: (props: PickerRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('PickerTrigger'), { surface, scope } = root
    const setElement = (node: unknown): void => { root.register('trigger', node) }
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, elementRef: setElement,
      type: props.as === 'button' ? 'button' : undefined, ...triggerDisabledAttributes(root.state.value.disabled),
      ...overlayTriggerAttributes(root.state.value.open, { haspopup: 'dialog', controls: surface.overlay?.context.controls.value }),
      onClick: surface.toggle, 'data-scope': scope, 'data-part': 'trigger',
    }), { default: () => slots['default']?.(root.state.value) })
  },
})

export const PickerAnchor = /* @__PURE__ */ defineComponent({
  name: 'SectilePickerAnchor', inheritAttrs: false, props: partProps,
  setup(props, { attrs, slots }) {
    const root = useRoot('PickerAnchor')
    const setElement = (node: unknown): void => { root.register('anchor', node) }
    return (): VNodeChild => h(Primitive, mergeProps({ role: 'group' }, root.controlProps.value, nameOf(root), attrs, {
      as: props.as, asChild: props.asChild, elementRef: setElement, 'data-scope': root.scope, 'data-part': 'anchor',
      'aria-describedby': joinDescriptions(attrs['aria-describedby'], root.controlProps.value['aria-describedby']),
    }), slots)
  },
})

export const PickerContent = /* @__PURE__ */ defineComponent({
  name: 'SectilePickerContent', inheritAttrs: false, props: partProps,
  slots: Object as SlotsType<{ default: (props: PickerContentSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('PickerContent'), { overlay } = root.surface
    const content = root.surface.useContent()
    const state = computed<PickerContentSlotProps>(() => Object.freeze({
      ...withRangeAnchor(root.kind, root.state.value, root.rangeAnchor.value), presentation: overlay?.context.presentation.value,
    }))
    const setElement = (node: unknown): void => {
      content.elementRef(node instanceof HTMLElement ? node : undefined)
      root.register('content', node)
    }
    return (): VNodeChild => !content.rendered() ? null : h(Primitive, mergeProps(overlay === undefined ? root.controlProps.value : nameOf(root), attrs, {
      as: props.as, asChild: props.asChild, elementRef: setElement,
      ...content.attributes(),
      ...(attrs['id'] === undefined ? {} : { id: attrs['id'] }),
      'aria-describedby': joinDescriptions(attrs['aria-describedby'], overlay === undefined && root.controlProps.value['aria-describedby']),
    }), { default: () => slots['default']?.(state.value) })
  },
})

/** Named, so that the declaration of every picker family refers to it instead of repeating it. */
export type PickerPortalComponent = DefineSetupFnComponent<PickerPortalProps, {}, SlotsType<{ default?: () => VNodeChild }>>
export const PickerPortal: PickerPortalComponent = /* @__PURE__ */ defineComponent({
  name: 'SectilePickerPortal', inheritAttrs: false,
  props: {
    to: { type: [String, Object] as PropType<string | HTMLElement>, default: undefined },
    disabled: { type: Boolean, default: false }, defer: { type: Boolean, default: false },
  },
  setup(props, { slots }) {
    useRoot('PickerPortal')
    return (): VNodeChild => h(HostPortal as Component, props, slots)
  },
})

// A calendar that is part of the page has no overlay, so these parts render nothing there.
const useOverlay = (part: string): OverlayContext | undefined => useRoot(part).surface.overlay?.context
/** The backdrop of the calendar while it is a sheet; otherwise it renders nothing. */
export const PickerOverlay: PopupPartComponent = /* @__PURE__ */ createOverlayPart('SectilePickerOverlay', useOverlay, true)
/** The grip of the calendar while it is a sheet. While it is mounted, swiping that sheet down closes it. */
export const PickerHandle: PopupPartComponent = /* @__PURE__ */ createHandlePart('SectilePickerHandle', useOverlay, swipeToDismiss)
export const PickerClose: PopupPartComponent = /* @__PURE__ */ createClosePart('SectilePickerClose', useOverlay)

export const PickerGrid = /* @__PURE__ */ defineComponent({
  name: 'SectilePickerGrid', inheritAttrs: false, props: partProps,
  slots: Object as SlotsType<{ default: (props: PickerRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('PickerGrid')
    const setElement = (node: unknown): void => { root.register('grid', node) }
    return (): VNodeChild => {
      const attributes = getCalendarGridAttributes(root.read())
      return h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef: setElement,
        ...attributes, 'aria-label': attributes['aria-label'] ?? attrs['aria-label'],
        'data-scope': root.scope, 'data-part': 'grid',
      }), { default: () => slots['default']?.(root.state.value) })
    }
  },
})

type CellState<Value> = Omit<PickerCellSlotProps, 'outsideMonth' | 'value'> & { readonly value: Value }

/** What a day, a month or a year shows. The calendar decides all of it, apart from what is current. */
function useCell<Value extends PickerYearValue, Slot extends CellState<Value> = CellState<Value>>(
  root: Context, { unit, part, read, extend }: {
    readonly unit: CalendarCellUnit
    readonly part: string
    readonly read: () => Value
    /** What the slot of this kind of cell is given besides. */
    readonly extend?: () => Omit<Slot, keyof CellState<Value>>
  },
): { state(): Slot; attributes(): Record<string, unknown> } {
  const place = computed<PickerCellPlace>((previous) => {
    const date = { month: 1, day: 1, ...read() }
    return previous !== undefined && compare(previous.date, date) === 0 ? previous : { date, unit }
  })
  // A cell reads the whole calendar here and nowhere else, so that a move draws only the cells that look different.
  const shown = computed<{ readonly slot: Slot; readonly semantics: ReturnType<typeof getCalendarCellAttributes> }>((previous) => {
    const { date } = place.value, { value: today } = root.today, calendar = root.read()
    const { selected, inRange, highlighted, available } = calendar.readCell(date, unit)
    return keepEqual(previous, {
      semantics: keepEqual(previous?.semantics, getCalendarCellAttributes(calendar, date, unit)),
      slot: keepEqual(previous?.slot, {
        value: read(), selected, inRange, highlighted,
        current: today !== null && date.year === today.year && (unit === 'year' || date.month === today.month) && (unit !== 'day' || date.day === today.day),
        disabled: root.configuration.value.disabled || !available,
        ...extend?.(),
      } as Slot),
    })
  })
  const setElement = useItemElement(() => place.value, root.surface.cells)
  return {
    state: () => shown.value.slot,
    attributes: () => {
      const { semantics, slot: { selected, inRange, highlighted, current, disabled } } = shown.value
      return {
        elementRef: setElement, disabled, ...semantics,
        'aria-current': current ? 'date' : undefined, 'data-current': current ? '' : undefined,
        'data-scope': root.scope, 'data-part': part, 'data-selected': selected ? '' : undefined,
        'data-in-range': inRange ? '' : undefined, 'data-highlighted': highlighted ? '' : undefined,
      }
    },
  }
}

export const PickerCell = /* @__PURE__ */ defineComponent({
  name: 'SectilePickerCell', inheritAttrs: false,
  props: { value: { type: Object as PropType<DateValue>, required: true }, ...buttonProps },
  slots: Object as SlotsType<{ default: (props: PickerCellSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('PickerCell'), listed = inject(monthListKey, false)
    const { state, attributes } = useCell<DateValue, PickerCellSlotProps>(root, {
      unit: 'day', part: 'cell', read: () => props.value,
      extend: () => {
        const { view } = root.state.value, { year, month } = props.value
        return { outsideMonth: !listed && (month !== view.month || year !== view.year) }
      },
    })
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, type: props.as === 'button' ? 'button' : undefined,
      'data-sectile-picker-date': formatDateValue(props.value), ...attributes(), 'data-outside-month': state().outsideMonth ? '' : undefined,
    }), { default: () => slots['default']?.(state()) })
  },
})

export function createPickerMonthCell(part = 'month-cell', name = 'SectilePickerMonthCell') {
  return defineComponent({
    name, inheritAttrs: false,
    props: { value: { type: Object as PropType<CalendarMonthValue>, required: true }, ...buttonProps },
    slots: Object as SlotsType<{ default: (props: PickerMonthCellSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const { state, attributes } = useCell<CalendarMonthValue>(useRoot(name), { unit: 'month', part, read: () => props.value })
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, type: props.as === 'button' ? 'button' : undefined,
        'data-sectile-picker-month': `${String(props.value.year).padStart(4, '0')}-${String(props.value.month).padStart(2, '0')}`, ...attributes(),
      }), { default: () => slots['default']?.(state()) })
    },
  })
}

export function createPickerYearCell(part = 'year-cell', name = 'SectilePickerYearCell') {
  return defineComponent({
    name, inheritAttrs: false,
    props: { value: { type: Object as PropType<PickerYearValue>, required: true }, ...buttonProps },
    slots: Object as SlotsType<{ default: (props: PickerYearCellSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const { state, attributes } = useCell<PickerYearValue>(useRoot(name), { unit: 'year', part, read: () => props.value })
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, type: props.as === 'button' ? 'button' : undefined,
        'data-sectile-picker-year': String(props.value.year), ...attributes(),
      }), { default: () => slots['default']?.(state()) })
    },
  })
}

export const PickerMonthCell = /* @__PURE__ */ createPickerMonthCell()
export const PickerYearCell = /* @__PURE__ */ createPickerYearCell()

export const dateTimeSubmissionLayout = {
  inspect(children: VNodeChild): number {
    let layout = 0
    visitFormComponents(children, component => { layout |= Number(component['__sectileSubmissionPart']) || 0 })
    return layout
  },
  includes(layout: number, part: PickerInputPart): boolean {
    const bit = part === 'date-input' || part === 'time-input' ? 1
      : part === 'start-date-input' || part === 'start-time-input' ? 2
        : part === 'end-date-input' || part === 'end-time-input' ? 4 : 0
    return (layout & bit) === 0
  },
}

export function createPickerInput(part: PickerInputPart, name: string, type: 'text' | 'hidden' = 'text') {
  return defineComponent({
    name, inheritAttrs: false,
    __sectileSubmissionPart: part === 'date-time-input' ? 1 : part === 'start-date-time-input' ? 2 : part === 'end-date-time-input' ? 4 : 0,
    props: { name: { type: String, default: undefined }, form: { type: String, default: undefined },
      readonly: { type: Boolean, default: false },
      as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'input' }, asChild: { type: Boolean, default: false } },
    setup(props, { attrs }) {
      const root = useRoot(name), field = root.field(part), { connect, editable } = field
      const connected = connect === undefined ? undefined
        : useConnectedElement(element => connect({ input: element as HTMLInputElement, readOnly: props.readonly, message: root.message }))
      const submissionAttributes = useFormSubmissionProps(pickerSubmission(part, () => null), props)
      const bindMetadata = useFormSubmissionMetadata(['disabled', 'readonly', 'required'])
      let shown: ShownInput | undefined
      const show = (element: HTMLInputElement | undefined): void => {
        if (shown?.element === element && shown?.readOnly === props.readonly) return
        if (shown !== undefined && element === undefined) root.hideInput(part, shown)
        shown = element === undefined ? undefined : { element, field, readOnly: props.readonly, reconnect: connected?.reconnect }
        if (shown !== undefined) root.showInput(part, shown)
      }
      const setElement = (node: unknown): void => {
        const element = node instanceof HTMLInputElement ? node : null
        bindMetadata(element)
        connected?.setElement(element)
        show(element ?? undefined)
      }
      watch(() => props.readonly, () => {
        connected?.reconnect()
        show(shown?.element)
      })
      // From here on the connection writes the text of a field that a person types in.
      const renderServerValue = inject(ssrContextKey, undefined) !== undefined
      let firstText: string | undefined
      const listeners = !editable ? {} : {
        onCompositionstart: () => { root.setComposing(part, true) }, onCompositionend: () => { root.setComposing(part, false) },
      }
      return (): VNodeChild => {
        root.read()
        const { disabled, readOnly: locked, required } = root.configuration.value, readOnly = props.readonly || locked || !editable
        const { type: _type, 'aria-label': label = attrs['aria-label'], placeholder, ...attributes } = type === 'text' ? field.getAttributes() : {}
        const said = type === 'text' ? fieldOf(root, part) : {}
        return h(Primitive, mergeProps(said, attrs, {
          as: props.as, asChild: props.asChild, elementRef: setElement,
          'aria-describedby': joinDescriptions(attrs['aria-describedby'], said['aria-describedby']),
          ...submissionAttributes.value,
          ...(!root.isSubmission(part) && props.name === undefined ? { name: undefined } : {}),
          ...attributes, 'aria-label': label,
          // The page may ask for its value in words of its own.
          placeholder: attrs['placeholder'] ?? placeholder,
          type, disabled, readOnly,
          ...(type === 'text' ? { 'aria-disabled': disabled ? 'true' : undefined, 'aria-readonly': readOnly ? 'true' : undefined } : {}),
          required: type === 'text' && required,
          ...(renderServerValue || !editable ? { value: field.text() } : { defaultValue: firstText ??= field.text() }),
          ...listeners, 'data-scope': root.scope, 'data-part': part,
        }))
      }
    },
  })
}

export function createPickerMove(unit: PickerNavigationUnit, direction: -1 | 1, name: string, part?: string) {
  return defineComponent({
    name, inheritAttrs: false, props: buttonProps,
    slots: Object as SlotsType<{ default: (props: PickerRootSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const root = useRoot(name)
      const disabled = computed(() => root.state.value.disabled || !root.calendarPeriodAvailable(unit, direction))
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, type: props.as === 'button' ? 'button' : undefined,
        disabled: disabled.value, onClick: () => root.move(unit, direction), 'data-scope': root.scope, 'data-part': part ?? `${direction < 0 ? 'previous' : 'next'}-${unit}`,
      }), { default: () => slots['default']?.(root.state.value) })
    },
  })
}

export function createPickerViewTrigger(view: CalendarViewMode, name: string) {
  return defineComponent({
    name, inheritAttrs: false, props: buttonProps,
    slots: Object as SlotsType<{ default: (props: PickerRootSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const root = useRoot(name)
      return (): VNodeChild => {
        const { disabled, viewMode, setViewMode } = root.state.value
        return h(Primitive, mergeProps(attrs, {
          as: props.as, asChild: props.asChild, type: props.as === 'button' ? 'button' : undefined,
          disabled, onClick: () => { setViewMode(view) }, 'aria-pressed': String(viewMode === view),
          'data-scope': root.scope, 'data-part': `${view}-view-trigger`, 'data-state': viewMode === view ? 'active' : 'inactive',
        }), { default: () => slots['default']?.(root.state.value) })
      }
    },
  })
}

function useRoot(part: string): Context {
  const root = inject(key, undefined)
  if (root === undefined) throw new TypeError(`${part} must be used inside a date picker root.`)
  return root
}
export function usePickerTimeChoices(part: string): Pick<Context, 'kind' | 'state' | 'active' | 'readTimeChoices' | 'selectTime'> {
  return useRoot(part)
}
export function usePickerMonthRoot(part: string): Pick<Context, 'scope' | 'state' | 'policies' | 'gridHasFocus'> {
  return useRoot(part)
}

/** The name of the inputs together, and of a popup, which needs one as a dialog: the label of the field around the picker, or else its own. */
function nameOf({ controlProps, configuration }: Context): Readonly<Record<string, unknown>> {
  const labelledBy = controlProps.value['aria-labelledby'], { label } = configuration.value
  return labelledBy !== undefined ? { 'aria-labelledby': labelledBy } : label !== undefined ? { 'aria-label': label } : {}
}
const wholeValueInputs: ReadonlySet<PickerInputPart> = new Set(['input', 'date-time-input'])
const timeInputs: ReadonlySet<PickerInputPart> = new Set(['time-input', 'start-time-input', 'end-time-input'])
/**
 * What the field around the picker says of one of its inputs. An input with the whole value goes by the label of the
 * field, unless the picker has one of its own; the others are named by their part, inside a group with that label. The
 * time beside a date repeats the description only when something is wrong.
 */
function fieldOf({ controlProps, configuration }: Context, part: PickerInputPart): Record<string, unknown> {
  const { 'aria-labelledby': labelledBy, 'aria-describedby': describedBy, 'aria-errormessage': errorMessage, 'aria-invalid': invalid } = controlProps.value
  const whole = wholeValueInputs.has(part)
  return defined({
    ...(whole ? { 'aria-invalid': invalid, 'aria-labelledby': configuration.value.label !== undefined ? undefined : labelledBy } : {}),
    ...(timeInputs.has(part) && invalid === undefined ? {} : { 'aria-describedby': describedBy, 'aria-errormessage': errorMessage }),
  })
}

/** The inputs of a kind. Those of a day come before those of a time, which can only be checked with its day. */
function inputsOf(kind: PickerKind): readonly PickerInputPart[] {
  return kind === 'calendar' || kind === 'date' ? ['input']
    : kind === 'date-range' ? ['start-input', 'end-input']
      : kind === 'date-time' ? ['date-time-input', 'date-input', 'time-input']
        : ['start-date-time-input', 'end-date-time-input', 'start-date-input', 'end-date-input', 'start-time-input', 'end-time-input']
}
/** The inputs that a form reads. One that shows a day and its time together takes the place of the two. */
function submittedParts(shown: ReadonlyMap<PickerInputPart, unknown>, kind: PickerKind): readonly PickerInputPart[] {
  const either = (whole: PickerInputPart, ...parts: PickerInputPart[]): readonly PickerInputPart[] => shown.has(whole) ? [whole] : parts
  return (kind === 'date-time' ? either('date-time-input', 'date-input', 'time-input')
    : kind !== 'date-time-range' ? inputsOf(kind)
      : [...either('start-date-time-input', 'start-date-input', 'start-time-input'), ...either('end-date-time-input', 'end-date-input', 'end-time-input')]
  ).filter(part => shown.has(part))
}
function pickerSubmission(part: PickerInputPart, element: () => HTMLInputElement | null): FormSubmissionRegistration {
  const relativeName = pickerRelativeName(part)
  return { element, ...(relativeName === undefined ? {} : { relativeName }), capabilities: hiddenInputSubmissionCapabilities }
}
function pickerRelativeName(part: PickerInputPart): string | undefined {
  switch (part) {
    case 'input': case 'date-time-input': return undefined
    case 'date-input': return 'date'
    case 'time-input': return 'time'
    case 'start-input': case 'start-date-time-input': return 'start'
    case 'end-input': case 'end-date-time-input': return 'end'
    case 'start-date-input': return 'start.date'
    case 'start-time-input': return 'start.time'
    case 'end-date-input': return 'end.date'
    case 'end-time-input': return 'end.time'
  }
}

/** The connection of a popup hears of `disabled` after the render, so that a trigger already shows its own state or that of the root. */
function disabledAfterRender(wanted: ComputedRef<PickerConfiguration>): ComputedRef<PickerConfiguration> {
  const disabled = shallowRef(wanted.value.disabled)
  watch(() => wanted.value.disabled, (next) => { disabled.value = next }, { flush: 'post' })
  return computed(() => wanted.value.disabled === disabled.value ? wanted.value : { ...wanted.value, disabled: disabled.value })
}

/** The part of a state that the calendar shows. */
function calendarOf(state: PickerState): PickerCalendarState { return state.calendar ?? state as PickerCalendarState }
function yearsFrom(first: number): PickerRootSlotProps['years'] {
  return Array.from({ length: yearsOfPage / yearsOfRow }, (_row, row) =>
    Array.from({ length: yearsOfRow }, (_column, column) => Object.freeze({ year: first + row * yearsOfRow + column })),
  )
}
function withRangeAnchor(kind: PickerKind, state: PickerRootSlotProps, rangeAnchor: DateValue | null): PickerRootSlotProps {
  return kind === 'date-range' || kind === 'date-time-range' ? Object.freeze({ ...state, rangeAnchor }) : state
}
function pickerTimes(kind: PickerKind, { time, startTime, endTime }: PickerState): object {
  return kind === 'date-time' ? { time } : kind === 'date-time-range' ? { startTime, endTime } : {}
}
/** Every change of a picker reaches all that is computed from it. What stays equal does not render again. */
function keepEqual<Shown extends object>(previous: Shown | undefined, next: Shown): Shown {
  if (previous === undefined) return next
  for (const key in next) if (previous[key] !== next[key]) return next
  return previous
}
function defined<Entries extends object>(entries: Entries): Partial<Entries> {
  return Object.fromEntries(Object.entries(entries).filter(([, value]) => value !== undefined)) as Partial<Entries>
}
