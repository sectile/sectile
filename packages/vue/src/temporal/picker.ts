import {
  Fragment, computed, defineComponent, h, inject, mergeProps, onBeforeUnmount, onMounted, onUpdated,
  nextTick, provide, shallowReactive, shallowRef, ssrContextKey, watch, type AllowedComponentProps, type Component,
  type ComponentCustomProps, type ComputedRef, type DefineSetupFnComponent, type InjectionKey, type PropType, type SlotsType, type VNodeChild,
  type VNodeProps, type ShallowRef,
} from 'vue'
import { getCalendarCellAttributes, getCalendarGridAttributes, getCalendarGridKey, type CalendarPolicies } from '@sectile/dom/temporal/calendar'
import type { DatePickerOptions, CalendarMonthValue, CalendarViewMode, LayerCloseReason, PopupOpenChangeRequestDetails } from '@sectile/dom/temporal/date-picker'
import type { DateRangePickerOptions } from '@sectile/dom/temporal/date-range-picker'
import type { DateTimePickerOptions } from '@sectile/dom/temporal/date-time-picker'
import type { DateTimeRangePickerOptions } from '@sectile/dom/temporal/date-time-range-picker'
import { formatDateValue, parseDateValue, type DateFieldFormat, type DateRange, type DateValue } from '@sectile/dom/temporal/date-field'
import type { DateTimeRange, DateTimeValue } from '@sectile/dom/temporal/date-time-field'
import type { DateTimeFieldFormat } from '@sectile/temporal/date-time-field'
import { dateTimeCalendarPolicies, type DateTimeChoiceLimits, type DateTimePickerPolicies, type DateTimePickerState } from '@sectile/temporal/date-time-picker'
import type { DateTimeRangePickerState } from '@sectile/temporal/date-time-range-picker'
import type { TimeFieldPrecision, TimeValue } from '@sectile/temporal/time-field'
import { unwrap } from '@sectile/core/result'
import { createCalendarMonth, createCalendarWeek, createCalendarYear, findCalendarPeriodTarget, isCalendarPeriodAvailable, isCalendarValueAvailable, tryCreateDatePeriodRange, tryCreateDatePeriodStart } from '@sectile/temporal/calendar'
import { compareDateValues as compare, createDateValue, daysInMonth, tryCreateDateValue } from '@sectile/temporal/date-field'
import type { FormSubmissionRegistration } from '../form/control.js'
import {
  hiddenInputSubmissionCapabilities,
  useCompositeFormControl,
  useFormSubmissionProps,
  useFormControlFlags,
  useFormSubmissionDefaults,
  useFormSubmissionMetadata,
  visitFormComponents,
} from '../form/control.js'
import { prepareDraft } from '../input/draft-preparation.js'
import { visuallyHiddenInputStyle } from '../input/native-input.js'
import { Primitive, type PrimitiveAs } from '../primitive.js'
import { useControlledStateInvariant } from '../internal/controlled-state.js'
import { useNextTickTask } from '../internal/scheduled-task.js'
import { HostPortal } from '../host-provider.js'
import type { DOMLayerPresentationSnapshot } from '@sectile/dom/dialog'
import { triggerDisabledAttributes } from '../internal/part-contract.js'
import { overlayTriggerAttributes, type OverlayContext, type OverlayRootEmit, type OverlayRootProps } from '../overlay/overlay-root.js'
import type { ChoicePopupRootExpose, ChoicePopupRootProps } from '../overlay/popup-choice.js'
import { useTemporalReferenceDate, useTemporalEditingFormatter } from './temporal-provider.js'
import type { PickerCapabilityConnection, PickerFamilyCapability } from './temporal.capability.js'
import type { PickerPopupBinding } from './internal/picker-popup.js'
import { useInlinePicker, type PickerSurface, type PickerSurfaceFamily } from './internal/picker-surface.js'
import { swipeToDismiss } from '@sectile/dom/placement'
import type { SheetRootProps, SheetRootSlotProps } from '../overlay/sheet.js'
import { createClosePart, createHandlePart, createOverlayPart, type PopupPartComponent } from '../overlay/surface-parts.js'
export type {
  ChoicePopupOpenChangeRequestHandler as PickerOpenChangeRequestHandler, ChoicePopupRootExpose as PickerRootExpose,
} from '../overlay/popup-choice.js'
export type { SheetRootSlotProps } from '../overlay/sheet.js'

export interface PickerPopupRootProps extends ChoicePopupRootProps, SheetRootProps {}

export type PickerKind = 'calendar' | 'date' | 'date-range' | 'date-time' | 'date-time-range'
export type PickerValue = DateValue | DateRange | DateTimeValue | DateTimeRange | null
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
export type PickerInputPart = 'input' | 'start-input' | 'end-input' | 'date-time-input' | 'date-input' | 'time-input' | 'start-date-time-input' | 'end-date-time-input' | 'start-date-input' | 'end-date-input' | 'start-time-input' | 'end-time-input'
export type PickerNavigationUnit = 'week' | 'month' | 'year'
export interface PickerYearValue { readonly year: number }
export interface PickerRootSlotProps<Value extends PickerValue = PickerValue> { readonly value: Value; readonly highlightedValue: DateValue; readonly open: boolean; readonly dates: readonly (readonly DateValue[])[]; readonly months: readonly (readonly CalendarMonthValue[])[]; readonly years: readonly (readonly PickerYearValue[])[]; readonly view: { readonly year: number; readonly month: number }; readonly viewMode: CalendarViewMode; readonly disabled: boolean; readonly: boolean
  /** Shows the week, the month or the months of a year, as a view trigger does. */
  readonly setViewMode: (value: CalendarViewMode) => void
}
export interface PickerContentSlotProps<Value extends PickerValue = PickerValue> extends PickerRootSlotProps<Value> {
  readonly presentation: DOMLayerPresentationSnapshot | undefined
}
export interface RangePickerRootSlotProps<Value extends DateRange | DateTimeRange | null> extends PickerRootSlotProps<Value> {
  readonly rangeAnchor: DateValue | null
}
/** The time a date-time picker holds, also before a day is chosen. It is null until the picker is mounted. */
export interface DateTimePickerTimeSlotProps { readonly time: TimeValue | null }
/** The times a date-time range picker holds, also before the days are chosen. They are null until the picker is mounted. */
export interface DateTimeRangePickerTimeSlotProps { readonly startTime: TimeValue | null; readonly endTime: TimeValue | null }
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
  readonly yearPageSize?: number
  /** Declares an `inline` prop, so the same root is a popup picker or an always-presented calendar. */
  readonly inlinable?: boolean
  /** A day grid that selects whole weeks: the value is the first day of a week and every day of a selected week is selected. */
  readonly weekSelection?: boolean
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

type PickerConnection = PickerCapabilityConnection
interface Context {
  readonly kind: PickerKind
  readonly scope: string
  readonly granularity: 'day' | 'month' | 'year'
  readonly surface: PickerSurface
  readonly labelledBy: string | undefined
  /** Root label; the DOM connection projects it on the grid and on root-labelled inputs. */
  readonly label: string | undefined
  /** Whether the highlighted date can be the grid's Tab entry, kept narrow so cells do not re-render through it. */
  readonly highlightedAvailable: ComputedRef<boolean>
  readonly formatInput: PickerFamilyCapability<PickerKind>['formatInput']
  inputAttributes(part: string): Readonly<Record<string, string>> | undefined
  readonly state: ComputedRef<PickerRootSlotProps>
  readonly rangeAnchor: Readonly<ShallowRef<DateValue | null>>
  readonly referenceDate: ComputedRef<DateValue>
  readonly active: Readonly<ShallowRef<boolean>>
  isSubmission(part: PickerInputPart): boolean
  isEditable(part: PickerInputPart): boolean
  readTimeChoices(endpoint?: 'start' | 'end'): PickerTimeChoiceSource
  selectTime(value: TimeValue, endpoint?: 'start' | 'end'): boolean
  rebindInputs(): void
  register(part: PickerInputPart | 'anchor' | 'content' | 'grid' | 'trigger', element?: HTMLElement): void
  setInputFocused(part: PickerInputPart, focused: boolean): void
  setInputComposing(part: PickerInputPart, composing: boolean): void
  registerCell(element: HTMLElement, value: DateValue): void
  move(unit: PickerNavigationUnit, direction: -1 | 1): void
  calendarPeriodAvailable(unit: PickerNavigationUnit, direction: -1 | 1): boolean
  handleGridKey(event: KeyboardEvent): void
  selectDate(value: DateValue): void
  selectMonth(value: CalendarMonthValue): void
  selectYear(value: PickerYearValue): void
  dayAvailable(value: DateValue): boolean
  /** The policies of a day, which a date-time picker's own bounds also narrow. */
  policies(): CalendarPolicies | undefined
  gridHasFocus(): boolean
  /** The ISO weekday a selected week starts on, or null when cells select single days. */
  weekStartsOn(): 1 | 2 | 3 | 4 | 5 | 6 | 7 | null
  periodAvailable(value: CalendarMonthValue | PickerYearValue): boolean
}
interface PickerTimeChoiceSource { readonly value: TimeValue | null; readonly limits: DateTimeChoiceLimits; readonly composing: boolean }
const key = Symbol('SectileDatePickerRoot')
/** Provided to the cells of a list of months, where every day belongs to the month it stands in. */
export const monthListKey: InjectionKey<boolean> = Symbol('SectilePickerMonthList')
const noPendingPickerValue = Symbol('no-pending-picker-value')
const partProps = { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false } }

type PopupPickerRootConfig = PickerRootConfig & { readonly popup: PickerPopupBinding }

export function createPickerRoot<Kind extends PickerKind>(capability: PickerFamilyCapability<Kind>, name: string, config: PopupPickerRootConfig & { readonly dateFormat: true }): PickerRootComponent<Kind, { readonly format?: DateFieldFormat }>
export function createPickerRoot<Kind extends PickerKind>(capability: PickerFamilyCapability<Kind>, name: string, config: PopupPickerRootConfig & { readonly dateTimeFormat: true }): PickerRootComponent<Kind, DateTimePickerPresentationProps>
export function createPickerRoot<Kind extends PickerKind>(capability: PickerFamilyCapability<Kind>, name: string, config: PopupPickerRootConfig & { readonly inlinable: true }): PickerRootComponent<Kind, { readonly inline?: boolean }>
export function createPickerRoot<Kind extends PickerKind>(capability: PickerFamilyCapability<Kind>, name: string, config: PopupPickerRootConfig): PickerRootComponent<Kind>
export function createPickerRoot<Kind extends PickerKind>(capability: PickerFamilyCapability<Kind>, name: string, config?: PickerRootConfig): CalendarRootComponent<Kind>
export function createPickerRoot<Kind extends PickerKind>(capability: PickerFamilyCapability<Kind>, name: string, config: PickerRootConfig = {}): CalendarRootComponent<Kind> | PickerRootComponent<Kind> {
  const kind = capability.kind
  const scope = config.scope ?? kind
  const granularity = config.granularity ?? 'day'
  const defaultView = config.defaultView ?? (granularity === 'day' ? 'month' : 'year')
  const yearPageSize = config.yearPageSize ?? 12
  const popup = config.popup
  const fieldFirst = popup !== undefined
  const weekSelection = config.weekSelection === true
  const dateTimeFormat = config.dateTimeFormat === true
  // An always-presented calendar has no visible input to carry native validation.
  const compositeConstraint = popup === undefined || granularity !== 'day' || kind === 'calendar' || kind === 'date-range' || kind === 'date-time-range'
  const selectionEventType = kind === 'calendar' || kind === 'date' || kind === 'date-range' ? 'select' : 'select-date'
  const component = defineComponent({
    __sectileFormLabelMode: 'labelledby',
    name, inheritAttrs: false,
    props: {
      ...(config.dateFormat === true ? { format: { type: Object as PropType<DateFieldFormat>, default: undefined } } : {}),
      ...(dateTimeFormat ? {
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
    setup(props, { emit: emitEvent, expose, slots }) {
      const runtimeProps = props as unknown as ResolvedPickerRootProps<Kind>
      const emit = emitEvent as unknown as {
        (event: 'update:modelValue', value: PickerValueFor<Kind>): void
        (event: 'update:highlightedValue', value: DateValue): void
      }
      // An inlinable root reads its `inline` prop once: an always-presented calendar does not turn into a popup later.
      const inline = popup === undefined || (config.inlinable === true && (props as unknown as { inline?: boolean }).inline === true)
      const flags = useFormControlFlags(runtimeProps)
      const elements = new Map<string, HTMLElement>()
      const submissionLayout = config.formLayout === undefined ? undefined : shallowRef(0)
      const constraint = shallowRef<HTMLSelectElement | null>(null)
      const constraintAttributes = useFormSubmissionDefaults({ element: constraint, capabilities: { form: true } })
      const hostReferenceDate = useTemporalReferenceDate()
      const formatter = useTemporalEditingFormatter()
      const requestedPresentation = computed(() => {
        if (granularity !== 'day') return undefined
        const explicit = dateTimeFormat ? { format: runtimeProps.format as DateTimeFieldFormat | undefined, precision: runtimeProps.precision } : undefined
        return capability.presentation?.(formatter, dateTimeFormat ? undefined : runtimeProps.format as DateFieldFormat | undefined, explicit)
      })
      const acceptedPresentation = dateTimeFormat ? shallowRef(requestedPresentation.value) : undefined
      const inputPresentation = acceptedPresentation ?? requestedPresentation
      const referenceDate = computed(() => runtimeProps.referenceDate ?? hostReferenceDate.value)
      const initialInputs = computed(() => capability.initialInputValues?.(referenceDate.value, runtimeProps.policies, inputPresentation.value))
      const localValue = shallowRef<PickerValue>(runtimeProps.modelValue !== undefined ? runtimeProps.modelValue : runtimeProps.defaultValue)
      const acceptedModel = dateTimeFormat ? shallowRef(runtimeProps.modelValue) : undefined
      const controlledModel = () => acceptedModel === undefined ? runtimeProps.modelValue : acceptedModel.value
      const rangeAnchor = shallowRef<DateValue | null>(null)
      const dateTimeState = shallowRef<DateTimePickerState | DateTimeRangePickerState>()
      const isEditable = (part: PickerInputPart): boolean =>
        fieldFirst && (kind === 'date' && part === 'input' || kind === 'date-range' && (part === 'start-input' || part === 'end-input'))
        || granularity === 'day' && !isPickerDisplayInput(part)
      const localHighlight = shallowRef<DateValue>(runtimeProps.highlightedValue ?? runtimeProps.defaultHighlightedValue ?? dateOf(localValue.value) ?? referenceDate.value)
      const periodReferenceYear = localHighlight.value.year
      const yearPageStart = shallowRef(localHighlight.value.year - Math.floor(yearPageSize / 2))
      // A date-time picker's own min and max also bound the days it offers.
      const dateTimeCalendar = computed(() => dateTimeCalendarPolicies((runtimeProps.policies ?? {}) as DateTimePickerPolicies))
      const calendarPolicies = (): CalendarPolicies | undefined => kind === 'date-time' || kind === 'date-time-range'
        ? dateTimeCalendar.value
        : runtimeProps.policies as CalendarPolicies | undefined
      const weekStartsOn = calendarPolicies()?.weekStartsOn
      const dates = shallowRef<readonly (readonly DateValue[])[]>(runtimeProps.defaultView === 'week'
        ? [createCalendarWeek(localHighlight.value, weekStartsOn)]
        : runtimeProps.defaultView === 'month' ? monthFor(localHighlight.value, weekStartsOn) : [])
      const months = shallowRef<readonly (readonly CalendarMonthValue[])[]>(runtimeProps.defaultView === 'year' ? yearFor(localHighlight.value.year) : [])
      const years = shallowRef<readonly (readonly PickerYearValue[])[]>(yearsFrom(yearPageStart.value, yearPageSize))
      const localView = shallowRef(Object.freeze({ year: localHighlight.value.year, month: localHighlight.value.month }))
      const localViewMode = shallowRef<CalendarViewMode>(runtimeProps.defaultView)
      const fixedMonthView = granularity === 'month' && runtimeProps.defaultView === 'year'
      const controlled = {
        value: useControlledStateInvariant(`${kind}PickerRoot`, 'modelValue', () => runtimeProps.modelValue),
        // The overlay root watches that this stays so.
        open: !inline && runtimeProps.open !== undefined,
        highlighted: useControlledStateInvariant(`${kind}PickerRoot`, 'highlightedValue', () => runtimeProps.highlightedValue),
      }
      const pendingValue = shallowRef<PickerValue | typeof noPendingPickerValue>(noPendingPickerValue)
      let mounted = false
      // Before the hooks of the surface, which connects and releases in its own.
      onMounted(() => { mounted = true })
      onBeforeUnmount(() => {
        mounted = false
        resetTask.cancel(); answerTask.cancel()
        initialState = undefined; initialFieldStates = undefined
        retainedState = undefined; retainedFieldStates = undefined
        focusedInputs.clear(); composingInputs.clear()
      })
      const family: PickerSurfaceFamily = {
        scope, disabled: () => flags.value.disabled,
        prepare: () => {
          const requested = requestedPresentation.value
          if (acceptedPresentation === undefined || acceptedPresentation.value === requested) return
          const current = dateTimeState.value
          if (current !== undefined) requested?.admitTimes?.('time' in current ? [current.time] : [current.startTime, current.endTime])
          acceptedPresentation.value = requested
        },
        retire: (connection) => {
          settleAnswer(connection)
          retainedState = connection.getSnapshot().state
          retainedFieldStates = connection.getFieldStates?.() ?? retainedFieldStates
        },
        connect: (options) => connect(options),
        syncOpen: (connection, open) => synchronize(connection, controlledModel(), open),
        publish: (connection) => { publish(connection) },
      }
      const surface = popup === undefined || inline ? useInlinePicker(family)
        : popup.use(family, runtimeProps as unknown as OverlayRootProps, emitEvent as unknown as OverlayRootEmit)
      const { active } = surface
      if (popup !== undefined) expose({ requestClose: surface.requestClose } satisfies ChoicePopupRootExpose)
      const state = computed<PickerRootSlotProps>(() => {
        const highlighted = runtimeProps.highlightedValue ?? localHighlight.value
        const value = controlled.value && pendingValue.value !== noPendingPickerValue
          ? pendingValue.value
          : controlledModel() ?? (controlled.value ? null : localValue.value)
        return Object.freeze({
          value,
          highlightedValue: highlighted, open: surface.open.value, dates: dates.value, months: months.value, years: years.value,
          view: localView.value, viewMode: localViewMode.value, disabled: flags.value.disabled, readonly: flags.value.readonly,
          setViewMode,
        })
      })
      const slotState = computed(() => {
        const current = withRangeAnchor(kind, state.value, rangeAnchor.value)
        return fieldFirst ? Object.freeze({ ...current, ...pickerTimes(kind, dateTimeState.value), sheet: surface.overlay?.sheet.value === true }) : current
      })
      const semanticTarget = (): HTMLElement | null => inline ? elements.get('content') ?? elements.get('grid') ?? null
        : elements.get('anchor') ?? firstPickerInput(elements, kind) ?? elements.get('trigger') ?? elements.get('content') ?? elements.get('grid') ?? null
      const focusTarget = (): HTMLElement | null => {
        if (!active.value) return null
        const first = kind === 'calendar' ? null : firstPickerInput(elements, kind)
        // A calendar and a summary keep their inputs hidden, for the submission alone.
        const input = first?.hidden ? null : first
        return (fieldFirst ? input : null) ?? elements.get('trigger') ?? input ?? elements.get('grid') ?? null
      }
      const participation = useCompositeFormControl({
        root: semanticTarget,
        focusTarget,
        validationTarget: () => constraint.value ?? semanticTarget(),
        submissions: () => pickerFormSubmissions(elements, kind),
        reset: () => resetTask.schedule(),
        prepareSubmission: () => prepareDraft({
          prepare: () => surface.connection()?.prepareSubmission?.(), unanswered: () => unanswered, held: () => runtimeProps.modelValue,
        }),
      })
      let baselinePending = false
      const valueTask = useNextTickTask(() => {
        if (!mounted || !active.value) return
        participation.refreshValue?.(baselinePending ? 'baseline' : 'value')
        baselinePending = false
      })
      const syncConstraintForm = (): void => {
        if (constraint.value === null) return
        const form = firstPickerInput(elements, kind)?.getAttribute('form') ?? constraintAttributes.value['form']
        if (typeof form === 'string') constraint.value.setAttribute('form', form)
        else constraint.value.removeAttribute('form')
      }
      onMounted(syncConstraintForm)
      onUpdated(syncConstraintForm)
      const periodAvailable = (value: CalendarMonthValue | PickerYearValue): boolean => {
        const policies = granularity === 'day' ? calendarPolicies() : runtimeProps.policies as PeriodPolicies | undefined
        if (granularity !== 'day') {
          const canonical = 'month' in value
            ? tryCreateDateValue(value.year, value.month, 1)
            : tryCreateDateValue(value.year, 1, 1)
          return canonical.ok && isCalendarPeriodAvailable(canonical.value, { unit: granularity, policies: policies ?? {} })
        }
        if ('month' in value) return monthAvailable(value, policies)
        return Array.from({ length: 12 }, (_entry, index) => index + 1)
          .some((month) => monthAvailable({ year: value.year, month }, policies))
      }
      const dayAvailable = (value: DateValue): boolean => weekSelection
        ? isCalendarPeriodAvailable(value, { unit: 'week', weekStartsOn: calendarPolicies()?.weekStartsOn ?? 1, policies: calendarPolicies() ?? {} })
        : isCalendarValueAvailable(value, calendarPolicies())
      const refreshCells = (): void => {
        if (!mounted || !active.value) return
        const grid = elements.get('grid'), connection = surface.connection()
        if (grid === undefined || connection === undefined) return
        grid.querySelectorAll<HTMLElement>('[data-sectile-picker-date]').forEach((element) => {
          const parsed = parseDateValue(element.dataset['sectilePickerDate'] ?? '')
          if (parsed.ok) connection.setCellAttributes(element, parsed.value)
        })
      }
      const publish = (connection: PickerCapabilityConnection): void => {
        const raw = connection.getSnapshot().state
        const picked = extractState(kind, raw); localValue.value = picked.value; localHighlight.value = picked.highlighted; rangeAnchor.value = picked.anchor
        if (kind === 'date-time' || kind === 'date-time-range') dateTimeState.value = raw as DateTimePickerState | DateTimeRangePickerState
        localView.value = picked.view; localViewMode.value = picked.viewMode
        dates.value = picked.viewMode === 'week' ? [connection.getWeek()] : picked.viewMode === 'month' ? connection.getMonth() : []
        months.value = picked.viewMode === 'year' || (fixedMonthView && picked.viewMode === 'month') ? connection.getYear() : []
        const pageStart = pageStartContaining(picked.highlighted.year, yearPageStart.value, yearPageSize)
        if (pageStart !== yearPageStart.value) {
          yearPageStart.value = pageStart
          years.value = yearsFrom(pageStart, yearPageSize)
        }
        refreshCells()
        void nextTick(refreshCells)
        if (participation.participating) valueTask.schedule()
      }
      /** Carries out an event of a part; its connection publishes what came of it. */
      const handle = (event: unknown): void => { if (active.value) surface.connection()?.handleEvent(event) }
      function setViewMode(value: CalendarViewMode): void { handle({ type: 'set-view-mode', value }) }
      let picking = false
      const gridHasFocus = (): boolean => elements.get('grid')?.contains(document.activeElement) === true
      const pickingFromGrid = (): boolean => picking || gridHasFocus()
      const pick = (event: { readonly type: string; readonly value: unknown }): void => {
        picking = true
        try { handle(event) } finally { picking = false }
      }
      // The highlight a controlled picker has reached while one key press takes several steps.
      let steppedHighlight: DateValue | null = null
      let retainedState: unknown
      let retainedFieldStates: unknown
      let initialState: unknown
      let initialFieldStates: unknown
      const resetTask = useNextTickTask(() => {
        if (!mounted || initialState === undefined) return
        const initial = extractState(kind, initialState)
        pendingValue.value = noPendingPickerValue
        focusedInputs.clear(); composingInputs.clear()
        surface.reset(runtimeProps.open ?? initial.open, () => {
          retainedState = initialState
          retainedFieldStates = controlled.value ? undefined : initialFieldStates
          rangeAnchor.value = initial.anchor
          localValue.value = controlled.value ? controlledModel() ?? null : initial.value
          localHighlight.value = controlled.highlighted ? runtimeProps.highlightedValue ?? initial.highlighted : initial.highlighted
          localViewMode.value = initial.viewMode
          baselinePending = true
        })
      })
      const connect = (surfaceOptions: Readonly<Record<string, unknown>>): PickerCapabilityConnection | undefined => {
        const viewMode = localViewMode.value
        if (inline && surfaceOptions['root'] === undefined && (!fieldFirst || firstPickerInput(elements, kind) === undefined)) return undefined
        const base: Record<string, unknown> = {
          ...surfaceOptions,
          ...(retainedState === undefined ? {} : { defaultState: retainedState }),
          ...(retainedFieldStates === undefined ? {} : { defaultFieldStates: retainedFieldStates }),
          // A surface in the page is always open and has no layer.
          ...(inline && kind !== 'calendar' ? { inline: true, defaultOpen: true } : {}),
          disabled: flags.value.disabled, readOnly: flags.value.readonly, required: flags.value.required,
          referenceDate: referenceDate.value,
          message: participation.message,
          ...(runtimeProps.label === undefined ? {} : { label: runtimeProps.label }), ...(runtimeProps.policies === undefined ? {} : { policies: runtimeProps.policies }),
          ...(controlled.value ? { value: controlledModel() } : { defaultValue: localValue.value }),
          ...(controlled.highlighted ? { highlightedValue: runtimeProps.highlightedValue } : { defaultHighlightedValue: localHighlight.value }),
          onValueChange: (value: PickerValue) => {
            localValue.value = value
            // A typed value shows until the owner answers; a picked cell shows only what the owner accepted.
            if (controlled.value && granularity === 'day' && !pickingFromGrid()) pendingValue.value = value
            unanswered = controlled.value
            emit('update:modelValue', value as PickerValueFor<Kind>)
            // After the event, so that the update the owner starts for it comes first.
            if (controlled.value) answerTask.schedule()
          },
          onHighlightedValueChange: (value: DateValue) => {
            if (steppedHighlight !== null) { steppedHighlight = value; return }
            localHighlight.value = value; emit('update:highlightedValue', value)
          },
        }
        if (granularity === 'day' || fieldFirst) {
          Object.assign(base, inputPresentation.value?.options)
          for (const part of inputParts(kind)) {
            const element = elements.get(part)
            if (element !== undefined) base[toDOMInputKey(part)] = element
          }
        }
        const connection = capability.connect(base)
        if (retainedState === undefined && viewMode !== 'month') connection.handleEvent({ type: 'set-view-mode', value: viewMode })
        if (initialState === undefined) {
          baselinePending = true
          initialState = connection.getSnapshot().state
          initialFieldStates = connection.getFieldStates?.()
        }
        retainedState = undefined
        retainedFieldStates = undefined
        return connection
      }
      const controlledValues = (value: PickerValue | undefined, open: boolean | undefined): Record<string, unknown> => ({
        ...(controlled.value ? { value } : {}), ...(controlled.open ? { open } : {}),
        ...(controlled.highlighted ? { highlightedValue: runtimeProps.highlightedValue } : {}),
      })
      /** The open state to pass on: the overlay root passes a controlled one to an attached popup itself. */
      const currentOpen = (connection: PickerCapabilityConnection): boolean | undefined =>
        surface.attached() ? extractState(kind, connection.getSnapshot().state).open : runtimeProps.open
      const synchronize = (connection: PickerCapabilityConnection, value: PickerValue | undefined, open: boolean | undefined): ReturnType<PickerCapabilityConnection['syncControlledValues']> => {
        const result = connection.syncControlledValues(controlledValues(value, open))
        // A rejected time keeps its own error.
        if (dateTimeFormat) unwrap(result)
        return result
      }
      /** Whether the owner has yet to answer a value this picker committed. */
      let unanswered = false
      // The update after a commit is the owner's answer: its value replaces the typed text, also the value it kept. A
      // connection that is due to be replaced settles too, since the next one takes over its text. A value it cannot hold
      // is left to the next one or was reported by the watcher of the model, so the last accepted one stays here.
      const settleAnswer = (connection = surface.connection()): void => {
        if (!unanswered || !mounted) return
        unanswered = false
        pendingValue.value = noPendingPickerValue
        if (connection === undefined) return
        const open = currentOpen(connection)
        if (connection.syncControlledValues(controlledValues(runtimeProps.modelValue, open)).ok) return
        connection.syncControlledValues(controlledValues(extractState(kind, connection.getSnapshot().state).value, open))
      }
      const answerTask = useNextTickTask(() => settleAnswer())
      const focusedInputs = new Set<PickerInputPart>()
      const composingInputs = shallowReactive(new Set<PickerInputPart>())
      const publishEditing = (): void => { surface.setEditing(focusedInputs.size > 0 || composingInputs.size > 0) }
      const setInputFocused = (part: PickerInputPart, focused: boolean): void => {
        if (!active.value) return
        if (focused) focusedInputs.add(part)
        else focusedInputs.delete(part)
        publishEditing()
      }
      const setInputComposing = (part: PickerInputPart, composing: boolean): void => {
        if (!active.value) return
        if (composing) composingInputs.add(part)
        else composingInputs.delete(part)
        publishEditing()
      }
      const moveBy = (unit: PickerNavigationUnit, delta: number): void => {
        const steps = Math.abs(delta), event = `${delta < 0 ? 'previous' : 'next'}-${unit}`
        const from = runtimeProps.highlightedValue, connection = surface.connection()
        if (from === undefined || steps < 2 || connection === undefined || !active.value) {
          for (let index = 0; index < steps; index += 1) handle(event)
          return
        }
        // A controlled highlight answers each step with the old day, so the steps run from one another and the
        // owner hears only where they end.
        const highlight = (value: DateValue): void => {
          const current = extractState(kind, connection.getSnapshot().state)
          connection.syncControlledValues({
            ...(controlled.value ? { value: current.value } : {}), ...(controlled.open ? { open: current.open } : {}), highlightedValue: value,
          })
        }
        steppedHighlight = from
        let reached = from
        try {
          for (let index = 0; index < steps; index += 1) {
            connection.handleEvent(event)
            reached = steppedHighlight
            highlight(reached)
          }
        } finally {
          steppedHighlight = null
          highlight(from)
        }
        if (compare(reached, from) !== 0) emit('update:highlightedValue', reached)
      }
      const selectMonth = (value: CalendarMonthValue): void => pick(granularity === 'month'
        ? { type: selectionEventType, value: createDateValue(value.year, value.month, 1) }
        : { type: 'select-month', value })
      const selectYear = (value: PickerYearValue): void => pick({ type: selectionEventType, value: createDateValue(value.year, 1, 1) })
      provide<Context>(key, {
        kind, scope, granularity, surface, state, rangeAnchor, referenceDate, active,
        get labelledBy() { const value = participation.controlProps.value['aria-labelledby']; return typeof value === 'string' ? value : undefined },
        get label() { return runtimeProps.label },
        highlightedAvailable: computed(() => {
          const highlighted = state.value.highlightedValue
          return granularity === 'day' ? dayAvailable(highlighted)
            : periodAvailable(granularity === 'month' ? { year: highlighted.year, month: highlighted.month } : { year: highlighted.year })
        }),
        weekStartsOn: () => weekSelection ? calendarPolicies()?.weekStartsOn ?? 1 : null,
        dayAvailable, policies: calendarPolicies,
        gridHasFocus,
        periodAvailable, formatInput: (granularity, part, inputValue) => {
          const value = !isEditable(part as PickerInputPart) && controlled.value ? controlledModel() ?? null : inputValue
          return value === null ? initialInputs.value?.[part] ?? ''
            : inputPresentation.value?.formatInput(part, value) ?? capability.formatInput(granularity, part, value)
        },
        inputAttributes: part => inputPresentation.value?.attributes[part] ?? (fieldFirst
          ? { placeholder: granularity === 'year' ? 'YYYY' : granularity === 'month' ? 'YYYY-MM' : 'YYYY-MM-DD', inputmode: 'numeric' } : undefined),
        isSubmission: part => config.formLayout?.includes(submissionLayout!.value, part) ?? true,
        isEditable,
        readTimeChoices: endpoint => {
          const state = dateTimeState.value
          const composing = (part: PickerInputPart) => composingInputs.has(part)
          if (kind === 'date-time') {
            const snapshot = state as DateTimePickerState | undefined
            const policies = runtimeProps.policies as DateTimePickerOptions['policies']
            return { value: snapshot?.time ?? null, composing: composing('time-input') || composing('date-time-input'), limits: {
              date: snapshot?.value?.date ?? null,
              ...(policies?.time?.min === undefined ? {} : { min: policies.time.min }),
              ...(policies?.time?.max === undefined ? {} : { max: policies.time.max }),
              ...(policies?.min === undefined ? {} : { dateTimeMin: policies.min }),
              ...(policies?.max === undefined ? {} : { dateTimeMax: policies.max }),
            } }
          }
          const snapshot = state as DateTimeRangePickerState | undefined
          const policies = runtimeProps.policies as DateTimeRangePickerOptions['policies']
          const target = endpoint ?? 'start', time = target === 'start' ? policies?.startTime : policies?.endTime
          const opposite = target === 'start' ? snapshot?.value?.end : snapshot?.value?.start
          return { value: (target === 'start' ? snapshot?.startTime : snapshot?.endTime) ?? null, composing: composing(`${target}-time-input`), limits: {
            date: snapshot?.value?.[target].date ?? null, endpoint: target,
            ...(opposite === undefined ? {} : { opposite }),
            ...(time?.min === undefined ? {} : { min: time.min }),
            ...(time?.max === undefined ? {} : { max: time.max }),
            ...(policies?.min === undefined ? {} : { dateTimeMin: policies.min }),
            ...(policies?.max === undefined ? {} : { dateTimeMax: policies.max }),
          } }
        },
        selectTime: (value, endpoint) => surface.connection()?.selectTime?.(value, endpoint) ?? false,
        rebindInputs: surface.rebindInputs,
        register: (part, element) => {
          if (elements.get(part) === element) return
          if (element === undefined) elements.delete(part); else elements.set(part, element)
          if (part === 'anchor' || part === 'content' || part === 'grid' || part === 'trigger') { surface.register(part, element); return }
          // An input that went holds no edit back.
          if (element === undefined && (focusedInputs.delete(part) || composingInputs.delete(part))) { composingInputs.delete(part); publishEditing() }
          surface.rebindInputs()
        },
        setInputFocused,
        setInputComposing,
        registerCell: (element, value) => surface.connection()?.setCellAttributes(element, value),
        calendarPeriodAvailable: (unit, direction) => {
          if (!runtimeProps.browsePeriods) return true
          const { highlightedValue: highlighted, view } = state.value
          const target = findCalendarPeriodTarget({ highlighted, view }, unit, direction, runtimeProps.policies as CalendarPolicies | undefined)
          return target.ok && target.value !== null
        },
        move: (unit, direction) => {
          if (kind === 'calendar' && runtimeProps.browsePeriods) handle({ type: 'browse-period', unit, direction })
          else if (granularity !== 'day' && unit === 'year') {
            handle({
              type: 'navigate-period', unit: granularity,
              direction: direction < 0 ? 'previous-page' : 'next-page', referenceYear: periodReferenceYear,
            })
          } else moveBy(unit, direction)
        },
        handleGridKey: (event) => {
          if (!active.value) return
          if ((granularity === 'day' && state.value.viewMode !== 'year') || event.altKey || event.ctrlKey || event.metaKey) return
          const highlighted = state.value.highlightedValue
          const grid = elements.get('grid'), key = grid === undefined ? event.key : getCalendarGridKey(event, grid)
          const claim = (): void => { event.preventDefault(); event.stopImmediatePropagation() }
          if (key === 'Enter' || key === ' ') {
            claim()
            if (granularity === 'year') selectYear({ year: highlighted.year })
            else selectMonth({ year: highlighted.year, month: highlighted.month })
            return
          }
          if (granularity !== 'day') {
            const direction = key === 'ArrowLeft' ? 'previous' : key === 'ArrowRight' ? 'next'
              : key === 'ArrowUp' ? 'above' : key === 'ArrowDown' ? 'below'
                : key === 'PageUp' ? 'previous-page' : key === 'PageDown' ? 'next-page'
                  : key === 'Home' ? 'start' : key === 'End' ? 'end' : null
            if (direction === null) return
            claim()
            handle({ type: 'navigate-period', unit: granularity, direction, referenceYear: periodReferenceYear })
            return
          }
          const years = key === 'PageUp' ? -1 : key === 'PageDown' ? 1 : 0
          const months = key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1
            : key === 'ArrowUp' ? -3 : key === 'ArrowDown' ? 3
              : key === 'Home' ? 1 - highlighted.month : key === 'End' ? 12 - highlighted.month : null
          if (years === 0 && months === null) return
          claim()
          if (years !== 0) moveBy('year', years)
          else if (months) moveBy('month', months)
        },
        selectDate: value => pick({ type: selectionEventType, value }),
        selectMonth,
        selectYear,
      })
      watch(active, (next) => {
        if (next) { void nextTick(refreshCells); return }
        focusedInputs.clear(); composingInputs.clear()
      }, { flush: 'sync' })
      watch([
        () => flags.value.disabled, () => flags.value.readonly, () => flags.value.required, () => runtimeProps.label, () => runtimeProps.policies,
        requestedPresentation,
      ], surface.rebuild)
      watch(referenceDate, (value) => {
        if (
          runtimeProps.highlightedValue === undefined
          && runtimeProps.defaultHighlightedValue === undefined
          && dateOf(runtimeProps.modelValue ?? runtimeProps.defaultValue) === null
        ) localHighlight.value = value
        surface.rebuild()
      })
      watch([() => runtimeProps.modelValue, () => runtimeProps.open, () => runtimeProps.highlightedValue], ([model], [previousModel]) => {
        if (model !== previousModel) pendingValue.value = noPendingPickerValue
        const connection = surface.connection()
        if (connection === undefined || surface.stale()) {
          // The connection that is due reads the props; only a time it could not show is refused here.
          if (acceptedModel === undefined || model === acceptedModel.value) return
          acceptedPresentation?.value?.admitTimes?.(timesOf(model ?? null))
          acceptedModel.value = model
          return
        }
        const result = synchronize(connection, model, currentOpen(connection))
        if (!result.ok) throw new TypeError(result.error.message)
        unanswered = false
        pendingValue.value = noPendingPickerValue
        if (acceptedModel !== undefined) acceptedModel.value = model
      })
      return (): VNodeChild => {
        const children: VNodeChild[] = [slots['default']?.(slotState.value as RootSlotFor<Kind>)]
        if (config.formLayout !== undefined) submissionLayout!.value = config.formLayout.inspect(children)
        const constraintValue = controlled.value && kind !== 'calendar' ? controlledModel() ?? null : state.value.value
        if (compositeConstraint) children.push(h('select', {
          ...constraintAttributes.value, ref: constraint,
          required: flags.value.required,
          disabled: !active.value || flags.value.disabled || flags.value.readonly,
          value: constraintValue === null ? '' : 'selected', tabindex: -1, 'aria-hidden': 'true', style: visuallyHiddenInputStyle,
          onInvalid: (event: Event) => { event.preventDefault(); focusTarget()?.focus() },
        }, [h('option', { value: '', selected: constraintValue === null }), h('option', { value: 'selected', selected: constraintValue !== null })]))
        return h(Fragment as Component, null, children)
      }
    },
  })
  return component as unknown as CalendarRootComponent<Kind>
}

export const PickerTrigger = /* @__PURE__ */ defineComponent({
  name: 'SectilePickerTrigger', inheritAttrs: false,
  props: { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false } },
  slots: Object as SlotsType<{ default: (props: PickerRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) { const root = useRoot('PickerTrigger'); return (): VNodeChild => h(Primitive, mergeProps(attrs, {
    as: props.as, asChild: props.asChild, elementRef: (node: unknown) => root.register('trigger', node instanceof HTMLElement ? node : undefined),
    type: props.as === 'button' ? 'button' : undefined, ...triggerDisabledAttributes(root.state.value.disabled),
    ...overlayTriggerAttributes(root.state.value.open, { haspopup: 'dialog', controls: root.surface.overlay?.controls.value }),
    onClick: root.surface.toggle, 'data-scope': root.scope, 'data-part': 'trigger',
  }), { default: () => slots['default']?.(root.state.value) }) },
})

export const PickerAnchor = /* @__PURE__ */ defineComponent({
  name: 'SectilePickerAnchor', inheritAttrs: false, props: partProps,
  setup(props, { attrs, slots }) { const root = useRoot('PickerAnchor'); return (): VNodeChild => h(Primitive, mergeProps(attrs, {
    as: props.as, asChild: props.asChild, elementRef: (node: unknown) => root.register('anchor', node instanceof HTMLElement ? node : undefined),
    'data-scope': root.scope, 'data-part': 'anchor',
  }), slots) },
})

export const PickerContent = /* @__PURE__ */ defineComponent({
  name: 'SectilePickerContent', inheritAttrs: false, props: partProps,
  slots: Object as SlotsType<{ default: (props: PickerContentSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('PickerContent')
    const content = root.surface.useContent()
    const state = computed<PickerContentSlotProps>(() => Object.freeze({
      ...withRangeAnchor(root.kind, root.state.value, root.rangeAnchor.value), presentation: root.surface.overlay?.presentation.value,
    }))
    // A dialog needs a name: its form label, or the picker's own label.
    const label = (): string | undefined => root.surface.overlay === undefined || root.labelledBy !== undefined ? undefined : root.label
    return (): VNodeChild => !content.rendered() ? null : h(Primitive, mergeProps({ 'aria-labelledby': root.labelledBy, 'aria-label': label() }, attrs, {
      as: props.as, asChild: props.asChild,
      elementRef: (node: unknown) => { const element = node instanceof HTMLElement ? node : undefined; content.elementRef(element); root.register('content', element) },
      ...content.attributes(),
      ...(attrs['id'] === undefined ? {} : { id: attrs['id'] }),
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
const useOverlay = (part: string): OverlayContext | undefined => useRoot(part).surface.overlay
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
    return (): VNodeChild => {
      const label = root.label ?? attrs['aria-label']
      const grid = getCalendarGridAttributes({
        highlightedAvailable: root.highlightedAvailable.value, disabled: root.state.value.disabled, readOnly: root.state.value.readonly,
        ...(typeof label === 'string' ? { label } : {}),
      })
      return h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef: (node: unknown) => root.register('grid', node instanceof HTMLElement ? node : undefined),
        role: grid['role'], 'aria-label': grid['aria-label'], 'aria-disabled': grid['aria-disabled'], 'aria-readonly': grid['aria-readonly'],
        'aria-multiselectable': root.kind === 'date-range' || root.kind === 'date-time-range' || root.weekStartsOn() !== null ? 'true' : undefined,
        tabindex: grid['tabindex'],
        onKeydown: root.handleGridKey, 'data-scope': root.scope, 'data-part': 'grid',
      }), { default: () => slots['default']?.(root.state.value) })
    }
  },
})

export const PickerCell = /* @__PURE__ */ defineComponent({
  name: 'SectilePickerCell', inheritAttrs: false,
  props: { value: { type: Object as PropType<DateValue>, required: true }, as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false } },
  slots: Object as SlotsType<{ default: (props: PickerCellSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) { const root = useRoot('PickerCell'), listed = inject(monthListKey, false); const state = computed<PickerCellSlotProps>(previous => {
    const next = cellState(root.state.value, props.value, root.dayAvailable(props.value), root.referenceDate.value, root.rangeAnchor.value, root.weekStartsOn())
    return keepCell(previous, listed && next.outsideMonth ? { ...next, outsideMonth: false } : next)
  }); return (): VNodeChild => h(Primitive, mergeProps(attrs, {
    as: props.as, asChild: props.asChild, type: props.as === 'button' ? 'button' : undefined,
    elementRef: (node: unknown) => { if (node instanceof HTMLElement) root.registerCell(node, props.value) },
    disabled: state.value.disabled,
    onClick: (event: MouseEvent) => { event.stopPropagation(); root.selectDate(props.value) },
    // Slot `disabled` already folds the root disabled state and date availability.
    ...getCalendarCellAttributes({ selected: state.value.selected || state.value.inRange, highlighted: state.value.highlighted, disabled: state.value.disabled }),
    'data-sectile-picker-date': formatDateValue(props.value),
    'aria-current': state.value.current ? 'date' : undefined, 'data-current': state.value.current ? '' : undefined,
    'data-scope': root.scope, 'data-part': 'cell', 'data-selected': state.value.selected ? '' : undefined,
    'data-in-range': state.value.inRange ? '' : undefined, 'data-highlighted': state.value.highlighted ? '' : undefined,
    'data-outside-month': state.value.outsideMonth ? '' : undefined,
  }), { default: () => slots['default']?.(state.value) }) },
})

export function createPickerMonthCell(part = 'month-cell', name = 'SectilePickerMonthCell') {
  return defineComponent({
    name, inheritAttrs: false,
    props: { value: { type: Object as PropType<CalendarMonthValue>, required: true }, as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false } },
    slots: Object as SlotsType<{ default: (props: PickerMonthCellSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const root = useRoot(name)
      const state = computed<PickerMonthCellSlotProps>(previous => keepCell(previous, {
        value: props.value,
        selected: periodContainsEndpoint(root.state.value.value, props.value.year, props.value.month)
          || periodContainsEndpoint(root.rangeAnchor.value, props.value.year, props.value.month),
        inRange: periodInRange(root.state.value.value, { ...props.value, day: 1 }, { ...props.value, day: daysInMonth(props.value.year, props.value.month) }),
        highlighted: root.state.value.highlightedValue.year === props.value.year && root.state.value.highlightedValue.month === props.value.month,
        current: props.value.year === root.referenceDate.value.year && props.value.month === root.referenceDate.value.month,
        disabled: root.state.value.disabled || !root.periodAvailable(props.value),
      }))
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, type: props.as === 'button' ? 'button' : undefined,
        disabled: state.value.disabled, tabIndex: state.value.highlighted && !state.value.disabled ? 0 : -1,
        onClick: (event: MouseEvent) => { event.stopPropagation(); if (!state.value.disabled) root.selectMonth(props.value) },
        role: 'gridcell', 'aria-selected': String(state.value.selected || state.value.inRange),
        'aria-disabled': String(state.value.disabled),
        'aria-current': state.value.current ? 'date' : undefined, 'data-current': state.value.current ? '' : undefined,
        'data-sectile-picker-month': `${String(props.value.year).padStart(4, '0')}-${String(props.value.month).padStart(2, '0')}`,
        'data-scope': root.scope, 'data-part': part, 'data-selected': state.value.selected ? '' : undefined,
        'data-in-range': state.value.inRange ? '' : undefined, 'data-highlighted': state.value.highlighted ? '' : undefined,
      }), { default: () => slots['default']?.(state.value) })
    },
  })
}

export function createPickerYearCell(part = 'year-cell', name = 'SectilePickerYearCell') {
  return defineComponent({
    name, inheritAttrs: false,
    props: { value: { type: Object as PropType<PickerYearValue>, required: true }, as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false } },
    slots: Object as SlotsType<{ default: (props: PickerYearCellSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const root = useRoot(name)
      const state = computed<PickerYearCellSlotProps>(previous => keepCell(previous, {
        value: props.value,
        selected: periodContainsEndpoint(root.state.value.value, props.value.year)
          || periodContainsEndpoint(root.rangeAnchor.value, props.value.year),
        inRange: periodInRange(root.state.value.value, { year: props.value.year, month: 1, day: 1 }, { year: props.value.year, month: 12, day: 31 }),
        highlighted: root.state.value.highlightedValue.year === props.value.year,
        current: props.value.year === root.referenceDate.value.year,
        disabled: root.state.value.disabled || !root.periodAvailable(props.value),
      }))
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, type: props.as === 'button' ? 'button' : undefined,
        disabled: state.value.disabled, tabIndex: state.value.highlighted && !state.value.disabled ? 0 : -1,
        onClick: (event: MouseEvent) => { event.stopPropagation(); if (!state.value.disabled) root.selectYear(props.value) },
        role: 'gridcell', 'aria-selected': String(state.value.selected || state.value.inRange),
        'aria-disabled': String(state.value.disabled),
        'aria-current': state.value.current ? 'date' : undefined,
        'data-sectile-picker-year': String(props.value.year),
        'data-scope': root.scope, 'data-part': part, 'data-selected': state.value.selected ? '' : undefined,
        'data-in-range': state.value.inRange ? '' : undefined, 'data-highlighted': state.value.highlighted ? '' : undefined,
        'data-current': state.value.current ? '' : undefined,
      }), { default: () => slots['default']?.(state.value) })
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
      const root = useRoot(name)
      const renderServerValue = inject(ssrContextKey, undefined) !== undefined
      const submissionAttributes = useFormSubmissionProps(pickerSubmission(part, () => null), props)
      const bindMetadata = useFormSubmissionMetadata(['disabled', 'readonly', 'required'])
      const browserOwned = type === 'text' && root.isEditable(part)
      // The DOM picker binds a field (or a display projection) to every visible input; only its date fields take the root label.
      const rootLabelled = type === 'text' && (root.kind === 'date' && part === 'input'
        || root.kind === 'date-time' && (part === 'date-time-input' || part === 'date-input'))
      watch(() => props.readonly, root.rebindInputs)
      return (): VNodeChild => {
        const readOnly = props.readonly || root.state.value.readonly || !browserOwned
        const label = rootLabelled ? root.label : undefined
        return h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild,
        ...(renderServerValue ? root.inputAttributes(part) : {}),
        elementRef: (node: unknown) => {
          const element = node instanceof HTMLInputElement ? node : null
          bindMetadata(element); root.register(part, element ?? undefined)
        },
        ...submissionAttributes.value,
        ...(!root.isSubmission(part) && props.name === undefined ? { name: undefined } : {}),
        type, disabled: root.state.value.disabled,
        readOnly,
        ...(type === 'text' ? {
          'aria-disabled': root.state.value.disabled ? 'true' : undefined,
          'aria-readonly': readOnly ? 'true' : undefined,
        } : {}),
        ...(label === undefined ? {} : { 'aria-label': label }),
        required: submissionAttributes.value['required'] === true,
        ...(renderServerValue || !browserOwned
          ? { value: root.formatInput(root.granularity, part, root.state.value.value) }
          : {}),
        onFocus: browserOwned ? () => root.setInputFocused(part, true) : undefined,
        onBlur: browserOwned ? () => root.setInputFocused(part, false) : undefined,
        onCompositionstart: browserOwned ? () => root.setInputComposing(part, true) : undefined,
        onCompositionend: browserOwned ? () => root.setInputComposing(part, false) : undefined,
        'data-scope': root.scope, 'data-part': part,
        }))
      }
    },
  })
}

function isPickerDisplayInput(part: PickerInputPart): boolean {
  return part === 'start-input'
    || part === 'end-input'
    || part === 'start-date-time-input'
    || part === 'end-date-time-input'
}

export function createPickerMove(unit: PickerNavigationUnit, direction: -1 | 1, name: string, part?: string) {
  return defineComponent({
    name, inheritAttrs: false, props: { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false } },
    slots: Object as SlotsType<{ default: (props: PickerRootSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const root = useRoot(name)
      const disabled = computed(() => root.state.value.disabled || (root.kind === 'calendar' && !root.calendarPeriodAvailable(unit, direction)))
      return (): VNodeChild => h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, type: props.as === 'button' ? 'button' : undefined,
        disabled: disabled.value, onClick: () => root.move(unit, direction), 'data-scope': root.scope, 'data-part': part ?? `${direction < 0 ? 'previous' : 'next'}-${unit}`,
      }), { default: () => slots['default']?.(root.state.value) })
    },
  })
}

export function createPickerViewTrigger(view: CalendarViewMode, name: string) {
  return defineComponent({
    name, inheritAttrs: false, props: { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false } },
    slots: Object as SlotsType<{ default: (props: PickerRootSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) { const root = useRoot(name); return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, type: props.as === 'button' ? 'button' : undefined,
      disabled: root.state.value.disabled, onClick: () => root.state.value.setViewMode(view), 'aria-pressed': String(root.state.value.viewMode === view),
      'data-scope': root.scope, 'data-part': `${view}-view-trigger`, 'data-state': root.state.value.viewMode === view ? 'active' : 'inactive',
    }), { default: () => slots['default']?.(root.state.value) }) },
  })
}

function useRoot(part: string): Context { const root = inject<Context>(key); if (root === undefined) throw new TypeError(`${part} must be used inside a date picker root.`); return root }
export function usePickerTimeChoices(part: string): Pick<Context, 'kind' | 'state' | 'active' | 'readTimeChoices' | 'selectTime'> {
  return useRoot(part)
}
export function usePickerMonthRoot(part: string): Pick<Context, 'scope' | 'state' | 'policies' | 'gridHasFocus'> {
  return useRoot(part)
}
function firstPickerInput(
  elements: ReadonlyMap<string, HTMLElement>,
  kind: PickerKind,
): HTMLInputElement | null {
  for (const part of inputParts(kind)) {
    const element = elements.get(part)
    if (element instanceof HTMLInputElement) return element
  }
  return null
}
function pickerFormSubmissions(
  elements: ReadonlyMap<string, HTMLElement>,
  kind: PickerKind,
): readonly FormSubmissionRegistration[] {
  const submission = (
    part: PickerInputPart,
  ): FormSubmissionRegistration | null => {
    const element = elements.get(part)
    if (!(element instanceof HTMLInputElement)) return null
    return pickerSubmission(part, () => element)
  }
  if (kind === 'calendar' || kind === 'date') return compactSubmissions(submission('input'))
  if (kind === 'date-range') {
    return compactSubmissions(
      submission('start-input'),
      submission('end-input'),
    )
  }
  if (kind === 'date-time') {
    const combined = submission('date-time-input')
    return combined === null
      ? compactSubmissions(submission('date-input'), submission('time-input'))
      : [combined]
  }
  const combinedStart = submission('start-date-time-input')
  const combinedEnd = submission('end-date-time-input')
  return compactSubmissions(
    combinedStart ?? submission('start-date-input'),
    combinedStart === null ? submission('start-time-input') : null,
    combinedEnd ?? submission('end-date-input'),
    combinedEnd === null ? submission('end-time-input') : null,
  )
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
function compactSubmissions(
  ...submissions: readonly (FormSubmissionRegistration | null)[]
): readonly FormSubmissionRegistration[] {
  return submissions.filter((submission): submission is FormSubmissionRegistration => submission !== null)
}
function monthFor(value: DateValue, weekStartsOn?: CalendarPolicies['weekStartsOn']): readonly (readonly DateValue[])[] {
  return createCalendarMonth({ year: value.year, month: value.month }, weekStartsOn)
}
function yearFor(year: number): readonly (readonly CalendarMonthValue[])[] {
  return createCalendarYear(year)
}
function yearsFrom(start: number, pageSize: number): readonly (readonly PickerYearValue[])[] {
  const columns = 4
  return Array.from({ length: Math.ceil(pageSize / columns) }, (_row, rowIndex) =>
    Array.from({ length: columns }, (_column, columnIndex) => Object.freeze({ year: start + rowIndex * columns + columnIndex })),
  )
}
function pageStartContaining(year: number, currentStart: number, pageSize: number): number {
  if (year < currentStart) return currentStart - Math.ceil((currentStart - year) / pageSize) * pageSize
  if (year >= currentStart + pageSize) return currentStart + Math.floor((year - currentStart) / pageSize) * pageSize
  return currentStart
}
interface PeriodPolicies {
  readonly min?: DateValue
  readonly max?: DateValue
  readonly unavailable?: (value: DateValue) => boolean
}
function monthAvailable(value: CalendarMonthValue, policies: PeriodPolicies | undefined): boolean {
  const days = daysInMonth(value.year, value.month)
  for (let day = 1; day <= days; day += 1) {
    if (isCalendarValueAvailable({ year: value.year, month: value.month, day }, policies)) return true
  }
  return false
}
function dateOf(value: PickerValue): DateValue | null { if (value === null) return null; if ('year' in value) return value; if ('date' in value) return value.date; const start = value.start; return 'date' in start ? start.date : start }
/** The times of a date-time value. */
function timesOf(value: PickerValue): readonly TimeValue[] {
  if (value === null || !('time' in value || 'start' in value)) return []
  return 'time' in value ? [value.time] : [value.start, value.end].flatMap(end => 'time' in end ? [end.time] : [])
}
function withRangeAnchor(kind: PickerKind, state: PickerRootSlotProps, rangeAnchor: DateValue | null): PickerRootSlotProps {
  if (kind !== 'date-range' && kind !== 'date-time-range') return state
  return Object.freeze({ ...state, rangeAnchor })
}
function pickerTimes(kind: PickerKind, state: DateTimePickerState | DateTimeRangePickerState | undefined): object | undefined {
  if (kind === 'date-time') return { time: (state as DateTimePickerState | undefined)?.time ?? null } satisfies DateTimePickerTimeSlotProps
  if (kind !== 'date-time-range') return undefined
  const range = state as DateTimeRangePickerState | undefined
  return { startTime: range?.startTime ?? null, endTime: range?.endTime ?? null } satisfies DateTimeRangePickerTimeSlotProps
}
function extractState(kind: PickerKind, raw: unknown): { value: PickerValue; anchor: DateValue | null; highlighted: DateValue; open: boolean; view: { readonly year: number; readonly month: number }; viewMode: CalendarViewMode } {
  const state = raw as Record<string, unknown>
  if (kind === 'calendar') return { value: state['value'] as PickerValue, anchor: null, highlighted: state['highlighted'] as DateValue, open: true, view: state['view'] as { readonly year: number; readonly month: number }, viewMode: state['viewMode'] as CalendarViewMode }
  if (kind === 'date') return { value: state['value'] as PickerValue, anchor: null, highlighted: state['highlighted'] as DateValue, open: state['open'] as boolean, view: state['view'] as { readonly year: number; readonly month: number }, viewMode: state['viewMode'] as CalendarViewMode }
  const calendar = state['calendar'] as Record<string, unknown>
  return { value: state['value'] as PickerValue, anchor: (state['anchor'] as DateValue | null | undefined) ?? null, highlighted: calendar['highlighted'] as DateValue, open: calendar['open'] as boolean, view: calendar['view'] as { readonly year: number; readonly month: number }, viewMode: calendar['viewMode'] as CalendarViewMode }
}
function cellState(state: PickerRootSlotProps, value: DateValue, available: boolean, referenceDate: DateValue, anchor: DateValue | null, weekStartsOn: 1 | 2 | 3 | 4 | 5 | 6 | 7 | null = null): PickerCellSlotProps {
  if (weekStartsOn !== null) return weekCellState(state, value, available, referenceDate, anchor, weekStartsOn)
  const selectedDate = dateOf(state.value); let selected = selectedDate !== null && compare(selectedDate, value) === 0; let inRange = false
  if (state.value !== null && !('year' in state.value) && !('date' in state.value)) {
    const start = 'date' in state.value.start ? state.value.start.date : state.value.start
    const end = 'date' in state.value.end ? state.value.end.date : state.value.end
    inRange = compare(start, value) <= 0 && compare(value, end) <= 0; selected = compare(start, value) === 0 || compare(end, value) === 0
  }
  selected ||= anchor !== null && compare(anchor, value) === 0
  return { value, selected, inRange, highlighted: compare(state.highlightedValue, value) === 0, current: compare(value, referenceDate) === 0, disabled: state.disabled || !available, outsideMonth: value.month !== state.view.month || value.year !== state.view.year }
}
/** Any change of a picker reaches every cell, and one whose state stays the same does not render again. */
function keepCell<Cell extends object>(previous: Cell | undefined, next: Cell): Cell {
  if (previous === undefined) return next
  for (const key in next) if (previous[key] !== next[key]) return next
  return previous
}
/** A cell of a week grid: a single value selects the days of its week; a range covers whole weeks and its end weeks are the selected ones. */
function weekCellState(state: PickerRootSlotProps, value: DateValue, available: boolean, referenceDate: DateValue, anchor: DateValue | null, weekStartsOn: 1 | 2 | 3 | 4 | 5 | 6 | 7): PickerCellSlotProps {
  const details = { unit: 'week', weekStartsOn } as const
  // A bound value may name its week by any of its days; the first one stands for it.
  const weekStart = (day: DateValue): DateValue => { const start = tryCreateDatePeriodStart(day, details); return start.ok ? start.value : day }
  const first = weekStart(value)
  let selected = false; let inRange = false
  const current = state.value
  if (current !== null && 'year' in current) selected = compare(weekStart(current), first) === 0
  else if (current !== null && 'start' in current && !('date' in current.start)) {
    const range = current as DateRange
    const covered = tryCreateDatePeriodRange(range, details)
    inRange = covered.ok && compare(covered.value.start, value) <= 0 && compare(value, covered.value.end) <= 0
    selected = compare(weekStart(range.start), first) === 0 || compare(weekStart(range.end), first) === 0
  }
  selected ||= anchor !== null && compare(anchor, first) === 0
  return { value, selected, inRange, highlighted: compare(state.highlightedValue, value) === 0, current: compare(value, referenceDate) === 0, disabled: state.disabled || !available, outsideMonth: value.month !== state.view.month || value.year !== state.view.year }
}
function isPeriod(date: DateValue | null, year: number, month?: number): boolean {
  return date !== null && date.year === year && (month === undefined || date.month === month)
}
function periodContainsEndpoint(value: PickerValue, year: number, month?: number): boolean {
  return isPeriod(dateOf(value), year, month)
    || (value !== null && 'end' in value && isPeriod(dateOf(value.end), year, month))
}
function periodInRange(value: PickerValue, start: DateValue, end: DateValue): boolean {
  if (value === null || 'year' in value || 'date' in value) return false
  const rangeStart = 'date' in value.start ? value.start.date : value.start
  const rangeEnd = 'date' in value.end ? value.end.date : value.end
  return compare(rangeStart, end) <= 0 && compare(start, rangeEnd) <= 0
}
function inputParts(kind: PickerKind): readonly PickerInputPart[] { return kind === 'calendar' || kind === 'date' ? ['input'] : kind === 'date-range' ? ['start-input', 'end-input'] : kind === 'date-time' ? ['date-time-input', 'date-input', 'time-input'] : ['start-date-time-input', 'end-date-time-input', 'start-date-input', 'end-date-input', 'start-time-input', 'end-time-input'] }
function toDOMInputKey(part: PickerInputPart): string {
  if (part === 'date-time-input') return 'dateTimeInput'
  if (part === 'start-date-time-input') return 'startDateTimeInput'
  if (part === 'end-date-time-input') return 'endDateTimeInput'
  return part.replace(/-([a-z])/g, (_match, letter: string) => letter.toUpperCase())
}
